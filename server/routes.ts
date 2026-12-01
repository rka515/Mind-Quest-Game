import crypto from 'node:crypto';
import express, { type Request, type RequestHandler, type Response, type Router } from 'express';
import type { Database } from './db.ts';
import {
  type AuthenticatedRequest,
  createGuestPlayer,
  createSessionToken,
  hashPassword,
  resolvePlayerMiddleware,
  setSessionCookie,
  verifyCsrfOrigin,
  verifyPassword,
} from './auth.ts';
import {
  calculateScore,
  DIFFICULTY_CONFIGS,
  DIFFICULTY_ORDER,
  evaluateGuess,
  evaluateUnlockedAchievements,
  generateSecretNumber,
  generateSmartHint,
} from './gameEngine.ts';
import type {
  AchievementItem,
  Difficulty,
  GameStatus,
  GuessRecord,
  GuessResult,
  HintRecord,
  PlayerPreferences,
  PlayerStatistics,
  ProximityCategory,
  ProximityTrend,
  SanitizedGameSession,
  ThemeId,
  UnlockedAchievement,
} from './types.ts';

interface DbGameSessionRow {
  id: string;
  player_id: string;
  difficulty: Difficulty;
  number_range_min: number;
  number_range_max: number;
  secret_number: number;
  status: GameStatus;
  attempts_used: number;
  attempts_limit: number | null;
  hints_used: number;
  hints_limit: number;
  hints_history_json: string;
  started_at: number;
  completed_at: number | null;
  elapsed_time_ms: number;
  time_limit_ms: number | null;
  score: number;
  performance_rating: string | null;
  celebration_level: string | null;
  loss_reason: string | null;
}

interface DbGuessRow {
  id: number;
  guess_value: number;
  result: GuessResult;
  proximity: ProximityCategory;
  trend: ProximityTrend;
  radar_ring: number;
  angle_deg: number;
  sequence_number: number;
  created_at: string;
}

const VALID_DIFFICULTIES = new Set<Difficulty>(['easy', 'medium', 'hard', 'extreme']);
const VALID_THEMES = new Set<ThemeId>(['golden-night', 'ember', 'midnight-gold']);

function asyncRoute(
  handler: (req: Request, res: Response) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}

// Simple sliding-window rate limiter per player + bucket
const rateBuckets = new Map<string, number[]>();
function isRateLimited(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(key, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return false;
}

async function getGuessesForSession(db: Database, sessionId: string): Promise<GuessRecord[]> {
  const rows = await db
    .prepare(
      `SELECT id, guess_value, result, proximity, trend, radar_ring, angle_deg, sequence_number, created_at
       FROM guesses
       WHERE game_session_id = ?
       ORDER BY sequence_number ASC`
    )
    .all<DbGuessRow>(sessionId);

  return rows.map((r) => ({
    id: r.id,
    guessValue: r.guess_value,
    result: r.result,
    proximity: r.proximity,
    trend: r.trend,
    radarRing: r.radar_ring,
    angleDeg: r.angle_deg,
    sequenceNumber: r.sequence_number,
    createdAt: r.created_at,
  }));
}

function parseHints(jsonStr: string): HintRecord[] {
  try {
    const parsed = JSON.parse(jsonStr);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function synchronizeActiveTimeout(
  db: Database,
  session: DbGameSessionRow
): Promise<DbGameSessionRow> {
  if (session.status !== 'active' || session.time_limit_ms === null) {
    return session;
  }
  const now = Date.now();
  const elapsed = Math.max(0, now - session.started_at);
  if (elapsed >= session.time_limit_ms) {
    await db.prepare(
      `UPDATE game_sessions
       SET status = 'lost', completed_at = ?, elapsed_time_ms = ?, loss_reason = 'time_expired'
       WHERE id = ? AND status = 'active'`
    ).run(now, session.time_limit_ms, session.id);

    await db.prepare(
      `UPDATE player_statistics
       SET games_played = games_played + 1, updated_at = CURRENT_TIMESTAMP
       WHERE player_id = ?`
    ).run(session.player_id);

    return {
      ...session,
      status: 'lost',
      completed_at: now,
      elapsed_time_ms: session.time_limit_ms,
      loss_reason: 'time_expired',
    };
  }
  return session;
}

async function sanitizeSession(
  db: Database,
  session: DbGameSessionRow,
  newlyUnlockedAchievements?: UnlockedAchievement[]
): Promise<SanitizedGameSession> {
  const guesses = await getGuessesForSession(db, session.id);
  const hints = parseHints(session.hints_history_json);

  const liveElapsed =
    session.status === 'active'
      ? Math.max(0, Date.now() - session.started_at)
      : session.elapsed_time_ms;

  const remainingTimeMs =
    session.time_limit_ms !== null
      ? Math.max(0, session.time_limit_ms - liveElapsed)
      : null;

  const attemptsRemaining =
    session.attempts_limit !== null
      ? Math.max(0, session.attempts_limit - session.attempts_used)
      : null;

  const payload: SanitizedGameSession = {
    id: session.id,
    difficulty: session.difficulty,
    numberRangeMin: session.number_range_min,
    numberRangeMax: session.number_range_max,
    status: session.status,
    attemptsUsed: session.attempts_used,
    attemptsLimit: session.attempts_limit,
    attemptsRemaining,
    hintsUsed: session.hints_used,
    hintsLimit: session.hints_limit,
    hintsRemaining: Math.max(0, session.hints_limit - session.hints_used),
    hints,
    startedAt: session.started_at,
    completedAt: session.completed_at,
    elapsedTimeMs: liveElapsed,
    timeLimitMs: session.time_limit_ms,
    remainingTimeMs,
    score: session.score,
    performanceRating: session.performance_rating,
    celebrationLevel: session.celebration_level,
    lossReason: session.loss_reason,
    guesses,
  };

  // CRITICAL SECURITY INVARIANT: Never expose secretNumber while status is 'active'
  if (session.status !== 'active') {
    payload.secretNumber = session.secret_number;
  }

  if (newlyUnlockedAchievements && newlyUnlockedAchievements.length > 0) {
    payload.newlyUnlockedAchievements = newlyUnlockedAchievements;
  }

  return payload;
}

async function getPlayerStatistics(db: Database, playerId: string): Promise<PlayerStatistics> {
  const stats = await db
    .prepare(
      `SELECT games_played, games_won, total_guesses, total_win_guesses,
              best_score, best_time_ms, highest_difficulty_won,
              wins_easy, wins_medium, wins_hard, wins_extreme
       FROM player_statistics WHERE player_id = ?`
    )
    .get<{
        games_played: number;
        games_won: number;
        total_guesses: number;
        total_win_guesses: number;
        best_score: number;
        best_time_ms: number | null;
        highest_difficulty_won: Difficulty | null;
        wins_easy: number;
        wins_medium: number;
        wins_hard: number;
        wins_extreme: number;
      }>(playerId);

  const achTotals = await db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM achievements) AS total_count,
        (SELECT COUNT(*) FROM player_achievements WHERE player_id = ?) AS unlocked_count`
    )
    .get<{ total_count: number; unlocked_count: number }>(playerId);

  if (!achTotals) {
    throw new Error('Failed to load achievement totals.');
  }

  if (!stats) {
    return {
      gamesPlayed: 0,
      gamesWon: 0,
      winRate: 0,
      totalGuesses: 0,
      averageGuessesPerWin: null,
      bestTimeMs: null,
      bestScore: 0,
      highestDifficultyWon: null,
      winsByDifficulty: { easy: 0, medium: 0, hard: 0, extreme: 0 },
      achievementsUnlocked: achTotals.unlocked_count,
      achievementsTotal: achTotals.total_count,
    };
  }

  const winRate =
    stats.games_played > 0 ? Math.round((stats.games_won / stats.games_played) * 1000) / 10 : 0;
  const averageGuessesPerWin =
    stats.games_won > 0
      ? Math.round((stats.total_win_guesses / stats.games_won) * 10) / 10
      : null;

  return {
    gamesPlayed: stats.games_played,
    gamesWon: stats.games_won,
    winRate,
    totalGuesses: stats.total_guesses,
    averageGuessesPerWin,
    bestTimeMs: stats.best_time_ms,
    bestScore: stats.best_score,
    highestDifficultyWon: stats.highest_difficulty_won,
    winsByDifficulty: {
      easy: stats.wins_easy,
      medium: stats.wins_medium,
      hard: stats.wins_hard,
      extreme: stats.wins_extreme,
    },
    achievementsUnlocked: achTotals.unlocked_count,
    achievementsTotal: achTotals.total_count,
  };
}

async function getPlayerPreferences(db: Database, playerId: string): Promise<PlayerPreferences> {
  const row = await db
    .prepare(
      `SELECT theme, sound_enabled, animations_enabled, reduced_motion
       FROM player_preferences WHERE player_id = ?`
    )
    .get<{
        theme: ThemeId;
        sound_enabled: number;
        animations_enabled: number;
        reduced_motion: number;
      }>(playerId);

  if (!row) {
    return {
      theme: 'golden-night',
      soundEnabled: true,
      animationsEnabled: true,
      reducedMotion: false,
    };
  }

  return {
    theme: row.theme,
    soundEnabled: row.sound_enabled === 1,
    animationsEnabled: row.animations_enabled === 1,
    reducedMotion: row.reduced_motion === 1,
  };
}

async function getPlayerAchievements(db: Database, playerId: string): Promise<AchievementItem[]> {
  const rows = await db
    .prepare(
      `SELECT a.id, a.achievement_key, a.title, a.description, a.icon, a.unlock_condition,
              pa.unlocked_at
       FROM achievements a
       LEFT JOIN player_achievements pa
         ON pa.achievement_id = a.id AND pa.player_id = ?
       ORDER BY a.id ASC`
    )
    .all<{
    id: number;
    achievement_key: string;
    title: string;
    description: string;
    icon: string;
    unlock_condition: string;
    unlocked_at: string | null;
  }>(playerId);

  return rows.map((r) => ({
    id: r.id,
    key: r.achievement_key,
    title: r.title,
    description: r.description,
    icon: r.icon,
    unlockCondition: r.unlock_condition,
    unlocked: r.unlocked_at !== null,
    unlockedAt: r.unlocked_at,
  }));
}

export function createApiRouter(db: Database): Router {
  const router = express.Router();

  router.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'mindquest-api' });
  });

  router.use(verifyCsrfOrigin);
  router.use(resolvePlayerMiddleware(db));

  // --- Auth & Player Identity ---
  router.get('/auth/me', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    res.json({
      player: authReq.player,
      preferences: await getPlayerPreferences(db, authReq.player.id),
      sessionToken: authReq.rawSessionToken,
    });
  }));

  router.patch('/auth/profile', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const rawName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    if (!rawName || rawName.length < 2 || rawName.length > 24) {
      res.status(400).json({ error: 'Display name must be between 2 and 24 characters.' });
      return;
    }
    const cleanName = rawName.replace(/[<>]/g, '');
    await db.prepare(`UPDATE players SET display_name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(
      cleanName,
      authReq.player.id
    );
    res.json({
      player: {
        ...authReq.player,
        displayName: cleanName,
      },
    });
  }));

  router.post('/auth/register', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    if (isRateLimited(`auth:${authReq.player.id}`, 10, 60_000)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName =
      typeof req.body?.displayName === 'string' && req.body.displayName.trim().length >= 2
        ? req.body.displayName.trim().slice(0, 24).replace(/[<>]/g, '')
        : username;

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      res.status(400).json({ error: 'Username must be 3–20 letters, numbers, or underscores.' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const existing = await db.prepare('SELECT id FROM players WHERE username = ?').get<{ id: string }>(username);
    if (existing) {
      res.status(409).json({ error: 'That username is already claimed.' });
      return;
    }

    const passwordHash = hashPassword(password);

    if (authReq.player.isGuest) {
      // Upgrade current guest player so they keep all stats, games, and achievements
      await db.prepare(
        `UPDATE players
         SET username = ?, password_hash = ?, display_name = ?, is_guest = 0, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      ).run(username, passwordHash, displayName, authReq.player.id);

      const newToken = await createSessionToken(db, authReq.player.id);
      setSessionCookie(req, res, newToken);

      res.status(201).json({
        player: {
          ...authReq.player,
          username,
          displayName,
          isGuest: false,
        },
        sessionToken: newToken,
      });
      return;
    }

    // Create a fresh registered account
    const id = `plr_${crypto.randomUUID()}`;
    await db.prepare(
      `INSERT INTO players (id, display_name, username, password_hash, is_guest)
       VALUES (?, ?, ?, ?, 0)`
    ).run(id, displayName, username, passwordHash);
    await db.prepare('INSERT INTO player_statistics (player_id) VALUES (?)').run(id);
    await db.prepare('INSERT INTO player_preferences (player_id) VALUES (?)').run(id);

    const newToken = await createSessionToken(db, id);
    setSessionCookie(req, res, newToken);

    const created = await db
      .prepare('SELECT id, display_name, username, is_guest, created_at FROM players WHERE id = ?')
      .get<{
      id: string;
      display_name: string;
      username: string;
      is_guest: number;
      created_at: string;
    }>(id);

    if (!created) {
      throw new Error('Failed to load the newly created player.');
    }

    res.status(201).json({
      player: {
        id: created.id,
        displayName: created.display_name,
        username: created.username,
        isGuest: false,
        createdAt: created.created_at,
      },
      sessionToken: newToken,
    });
  }));

  router.post('/auth/login', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    if (isRateLimited(`auth:${authReq.player.id}`, 10, 60_000)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a moment.' });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const row = await db
      .prepare(
        'SELECT id, display_name, username, password_hash, is_guest, created_at FROM players WHERE username = ?'
      )
      .get<{
          id: string;
          display_name: string;
          username: string;
          password_hash: string | null;
          is_guest: number;
          created_at: string;
        }>(username);

    if (!row || !row.password_hash || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const newToken = await createSessionToken(db, row.id);
    setSessionCookie(req, res, newToken);

    res.json({
      player: {
        id: row.id,
        displayName: row.display_name,
        username: row.username,
        isGuest: row.is_guest === 1,
        createdAt: row.created_at,
      },
      preferences: await getPlayerPreferences(db, row.id),
      sessionToken: newToken,
    });
  }));

  router.post('/auth/logout', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    await db.prepare('DELETE FROM player_sessions WHERE token_hash = ?').run(authReq.sessionTokenHash);

    const guest = await createGuestPlayer(db);
    const newToken = await createSessionToken(db, guest.id);
    setSessionCookie(req, res, newToken);

    res.json({
      player: guest,
      preferences: await getPlayerPreferences(db, guest.id),
      sessionToken: newToken,
    });
  }));

  // --- Game Session Endpoints ---
  router.get('/game/difficulties', (_req: Request, res: Response) => {
    res.json({ difficulties: Object.values(DIFFICULTY_CONFIGS) });
  });

  router.get('/game/active', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const row = await db
      .prepare(
        `SELECT * FROM game_sessions
         WHERE player_id = ? AND status = 'active'
         ORDER BY started_at DESC LIMIT 1`
      )
      .get<DbGameSessionRow>(authReq.player.id);

    if (!row) {
      res.json({ session: null });
      return;
    }

    const synced = await synchronizeActiveTimeout(db, row);
    if (synced.status !== 'active') {
      res.json({ session: await sanitizeSession(db, synced) });
      return;
    }

    res.json({ session: await sanitizeSession(db, synced) });
  }));

  router.post('/game/start', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const rawDifficulty = req.body?.difficulty;

    if (typeof rawDifficulty !== 'string' || !VALID_DIFFICULTIES.has(rawDifficulty as Difficulty)) {
      res.status(400).json({ error: 'Invalid difficulty level selected.' });
      return;
    }

    const difficulty = rawDifficulty as Difficulty;
    const cfg = DIFFICULTY_CONFIGS[difficulty];
    const now = Date.now();

    // Mark any lingering active session as abandoned cleanly
    const activeRows = await db
      .prepare(`SELECT id, started_at, attempts_used FROM game_sessions WHERE player_id = ? AND status = 'active'`)
      .all<{ id: string; started_at: number; attempts_used: number }>(authReq.player.id);

    for (const active of activeRows) {
      const elapsed = Math.max(0, now - active.started_at);
      await db.prepare(
        `UPDATE game_sessions
         SET status = 'abandoned', completed_at = ?, elapsed_time_ms = ?, loss_reason = 'abandoned'
         WHERE id = ?`
      ).run(now, elapsed, active.id);
      if (active.attempts_used > 0) {
        await db.prepare(
          `UPDATE player_statistics SET games_played = games_played + 1, updated_at = CURRENT_TIMESTAMP WHERE player_id = ?`
        ).run(authReq.player.id);
      }
    }

    const sessionId = `gm_${crypto.randomUUID()}`;
    const secretNumber = generateSecretNumber(cfg.min, cfg.max);

    await db.prepare(
      `INSERT INTO game_sessions (
        id, player_id, difficulty, number_range_min, number_range_max,
        secret_number, status, attempts_used, attempts_limit,
        hints_used, hints_limit, hints_history_json,
        started_at, elapsed_time_ms, time_limit_ms, score
      ) VALUES (?, ?, ?, ?, ?, ?, 'active', 0, ?, 0, ?, '[]', ?, 0, ?, 0)`
    ).run(
      sessionId,
      authReq.player.id,
      difficulty,
      cfg.min,
      cfg.max,
      secretNumber,
      cfg.attemptsLimit,
      cfg.hintsLimit,
      now,
      cfg.timeLimitMs
    );

    const created = await db
      .prepare('SELECT * FROM game_sessions WHERE id = ?')
      .get<DbGameSessionRow>(sessionId);

    if (!created) {
      throw new Error('Failed to load the newly created game session.');
    }

    res.status(201).json({ session: await sanitizeSession(db, created) });
  }));

  router.post('/game/guess', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
    const inputGuess = req.body?.guess;
    const parsedGuess =
      typeof inputGuess === 'number'
        ? inputGuess
        : typeof inputGuess === 'string' && /^\d+$/.test(inputGuess.trim())
          ? Number(inputGuess.trim())
          : NaN;

    if (!sessionId) {
      res.status(400).json({ error: 'Session ID is required.' });
      return;
    }

    if (isRateLimited(`guess:${authReq.player.id}:${sessionId}`, 30, 10_000)) {
      res.status(429).json({ error: 'Slow down slightly before submitting another guess.' });
      return;
    }

    if (!Number.isFinite(parsedGuess) || !Number.isInteger(parsedGuess)) {
      res.status(400).json({ error: 'Please enter a valid whole number.' });
      return;
    }
    const rawGuess = parsedGuess;

    const row = await db
      .prepare('SELECT * FROM game_sessions WHERE id = ? AND player_id = ?')
      .get<DbGameSessionRow>(sessionId, authReq.player.id);

    if (!row) {
      res.status(404).json({ error: 'Game session not found.' });
      return;
    }

    const session = await synchronizeActiveTimeout(db, row);
    if (session.status !== 'active') {
      res.status(409).json({
        error: 'This game session has already ended.',
        session: await sanitizeSession(db, session),
      });
      return;
    }

    if (rawGuess < session.number_range_min || rawGuess > session.number_range_max) {
      res.status(400).json({
        error: `Guess must be between ${session.number_range_min} and ${session.number_range_max}.`,
      });
      return;
    }

    const existingGuesses = await getGuessesForSession(db, session.id);
    if (existingGuesses.some((g) => g.guessValue === rawGuess)) {
      res.status(409).json({ error: `You already tried ${rawGuess} in this round.` });
      return;
    }

    const previousDistance =
      existingGuesses.length > 0
        ? Math.abs(existingGuesses[existingGuesses.length - 1].guessValue - session.secret_number)
        : null;

    const sequenceNumber = existingGuesses.length + 1;
    const evaluation = evaluateGuess(
      rawGuess,
      session.secret_number,
      session.number_range_min,
      session.number_range_max,
      previousDistance,
      session.id,
      sequenceNumber
    );

    const now = Date.now();
    const elapsedTimeMs = Math.max(0, now - session.started_at);
    const newAttemptsUsed = session.attempts_used + 1;

    await db.prepare(
      `INSERT INTO guesses (
        game_session_id, guess_value, result, proximity, trend, radar_ring, angle_deg, sequence_number
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      session.id,
      rawGuess,
      evaluation.result,
      evaluation.proximity,
      evaluation.trend,
      evaluation.radarRing,
      evaluation.angleDeg,
      sequenceNumber
    );

    await db.prepare(
      `UPDATE player_statistics
       SET total_guesses = total_guesses + 1, updated_at = CURRENT_TIMESTAMP
       WHERE player_id = ?`
    ).run(authReq.player.id);

    let newlyUnlocked: UnlockedAchievement[] = [];

    if (evaluation.result === 'correct') {
      const scoreResult = calculateScore({
        difficulty: session.difficulty,
        attemptsUsed: newAttemptsUsed,
        elapsedTimeMs,
        hintsUsed: session.hints_used,
      });

      await db.prepare(
        `UPDATE game_sessions
         SET status = 'won', attempts_used = ?, completed_at = ?, elapsed_time_ms = ?,
             score = ?, performance_rating = ?, celebration_level = ?
         WHERE id = ?`
      ).run(
        newAttemptsUsed,
        now,
        elapsedTimeMs,
        scoreResult.score,
        scoreResult.performanceRating,
        scoreResult.celebrationLevel,
        session.id
      );

      // Update player statistics cleanly
      const currentStats = await db
        .prepare('SELECT best_score, best_time_ms, highest_difficulty_won FROM player_statistics WHERE player_id = ?')
        .get<{
        best_score: number;
        best_time_ms: number | null;
        highest_difficulty_won: Difficulty | null;
      }>(authReq.player.id);

      if (!currentStats) {
        throw new Error('Failed to load player statistics while recording a win.');
      }

      const nextBestScore = Math.max(currentStats.best_score, scoreResult.score);
      const nextBestTime =
        currentStats.best_time_ms === null
          ? elapsedTimeMs
          : Math.min(currentStats.best_time_ms, elapsedTimeMs);
      const nextHighestDiff =
        !currentStats.highest_difficulty_won ||
        DIFFICULTY_ORDER[session.difficulty] > DIFFICULTY_ORDER[currentStats.highest_difficulty_won]
          ? session.difficulty
          : currentStats.highest_difficulty_won;

      const diffCol =
        session.difficulty === 'easy'
          ? 'wins_easy'
          : session.difficulty === 'medium'
            ? 'wins_medium'
            : session.difficulty === 'hard'
              ? 'wins_hard'
              : 'wins_extreme';

      await db.prepare(
        `UPDATE player_statistics
         SET games_played = games_played + 1,
             games_won = games_won + 1,
             total_win_guesses = total_win_guesses + ?,
             best_score = ?,
             best_time_ms = ?,
             highest_difficulty_won = ?,
             ${diffCol} = ${diffCol} + 1,
             updated_at = CURRENT_TIMESTAMP
         WHERE player_id = ?`
      ).run(newAttemptsUsed, nextBestScore, nextBestTime, nextHighestDiff, authReq.player.id);

      // Evaluate and persist achievements
      const existingAchRows = await db
        .prepare(
          `SELECT a.achievement_key FROM player_achievements pa
           JOIN achievements a ON a.id = pa.achievement_id
           WHERE pa.player_id = ?`
        )
        .all<{ achievement_key: string }>(authReq.player.id);

      const alreadyUnlocked = new Set(existingAchRows.map((r) => r.achievement_key));
      const newKeys = evaluateUnlockedAchievements({
        difficulty: session.difficulty,
        attemptsUsed: newAttemptsUsed,
        elapsedTimeMs,
        hintsUsed: session.hints_used,
        score: scoreResult.score,
        alreadyUnlockedKeys: alreadyUnlocked,
      });

      if (newKeys.length > 0) {
        const findAch = db.prepare(
          'SELECT id, achievement_key, title, description, icon FROM achievements WHERE achievement_key = ?'
        );
        const insertAch = db.prepare(
          `INSERT INTO player_achievements (player_id, achievement_id, game_session_id)
           VALUES (?, ?, ?) ON CONFLICT (player_id, achievement_id) DO NOTHING`
        );
        for (const key of newKeys) {
          const ach = await findAch.get<{
            id: number;
            achievement_key: string;
            title: string;
            description: string;
            icon: string;
          }>(key);
          if (ach) {
            await insertAch.run(authReq.player.id, ach.id, session.id);
            newlyUnlocked.push({
              key: ach.achievement_key,
              title: ach.title,
              description: ach.description,
              icon: ach.icon,
              unlockedAt: new Date(now).toISOString(),
            });
          }
        }
      }
    } else if (session.attempts_limit !== null && newAttemptsUsed >= session.attempts_limit) {
      await db.prepare(
        `UPDATE game_sessions
         SET status = 'lost', attempts_used = ?, completed_at = ?, elapsed_time_ms = ?, loss_reason = 'attempts_exhausted'
         WHERE id = ?`
      ).run(newAttemptsUsed, now, elapsedTimeMs, session.id);

      await db.prepare(
        `UPDATE player_statistics
         SET games_played = games_played + 1, updated_at = CURRENT_TIMESTAMP
         WHERE player_id = ?`
      ).run(authReq.player.id);
    } else {
      await db.prepare(
        `UPDATE game_sessions SET attempts_used = ?, elapsed_time_ms = ? WHERE id = ?`
      ).run(newAttemptsUsed, elapsedTimeMs, session.id);
    }

    const updated = await db
      .prepare('SELECT * FROM game_sessions WHERE id = ?')
      .get<DbGameSessionRow>(session.id);

    if (!updated) {
      throw new Error('Failed to reload the game session after submitting a guess.');
    }

    res.json({
      session: await sanitizeSession(db, updated, newlyUnlocked),
      lastGuess: {
        guessValue: rawGuess,
        result: evaluation.result,
        proximity: evaluation.proximity,
        trend: evaluation.trend,
      },
    });
  }));

  router.post('/game/hint', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';

    if (!sessionId) {
      res.status(400).json({ error: 'Session ID is required.' });
      return;
    }

    if (isRateLimited(`hint:${authReq.player.id}:${sessionId}`, 10, 10_000)) {
      res.status(429).json({ error: 'Please wait before requesting another hint.' });
      return;
    }

    const row = await db
      .prepare('SELECT * FROM game_sessions WHERE id = ? AND player_id = ?')
      .get<DbGameSessionRow>(sessionId, authReq.player.id);

    if (!row) {
      res.status(404).json({ error: 'Game session not found.' });
      return;
    }

    const session = await synchronizeActiveTimeout(db, row);
    if (session.status !== 'active') {
      res.status(409).json({
        error: 'Cannot request a hint on a finished game.',
        session: await sanitizeSession(db, session),
      });
      return;
    }

    if (session.hints_used >= session.hints_limit) {
      res.status(400).json({ error: 'All hints for this hunt have been used.' });
      return;
    }

    const existingHints = parseHints(session.hints_history_json);
    const guesses = await getGuessesForSession(db, session.id);

    const hint = generateSmartHint({
      secretNumber: session.secret_number,
      difficulty: session.difficulty,
      min: session.number_range_min,
      max: session.number_range_max,
      guesses,
      existingHints,
    });

    if (!hint) {
      res.status(400).json({
        error: 'Your guesses have already narrowed the target down too far for another safe hint.',
      });
      return;
    }

    const hintRecord: HintRecord = {
      index: existingHints.length + 1,
      type: hint.type,
      message: hint.message,
      createdAt: new Date().toISOString(),
    };

    const nextHints = [...existingHints, hintRecord];
    await db.prepare(
      `UPDATE game_sessions
       SET hints_used = ?, hints_history_json = ?
       WHERE id = ?`
    ).run(nextHints.length, JSON.stringify(nextHints), session.id);

    const updated = await db
      .prepare('SELECT * FROM game_sessions WHERE id = ?')
      .get<DbGameSessionRow>(session.id);

    if (!updated) {
      throw new Error('Failed to reload the game session after recording a hint.');
    }

    res.json({
      hint: hintRecord,
      session: await sanitizeSession(db, updated),
    });
  }));

  router.get('/game/session/:sessionId', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const row = await db
      .prepare('SELECT * FROM game_sessions WHERE id = ? AND player_id = ?')
      .get<DbGameSessionRow>(req.params.sessionId, authReq.player.id);

    if (!row) {
      res.status(404).json({ error: 'Game session not found.' });
      return;
    }

    const synced = await synchronizeActiveTimeout(db, row);
    res.json({ session: await sanitizeSession(db, synced) });
  }));

  router.post('/game/session/:sessionId/resume', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const row = await db
      .prepare('SELECT * FROM game_sessions WHERE id = ? AND player_id = ?')
      .get<DbGameSessionRow>(req.params.sessionId, authReq.player.id);

    if (!row) {
      res.status(404).json({ error: 'Game session not found.' });
      return;
    }

    const synced = await synchronizeActiveTimeout(db, row);
    res.json({ session: await sanitizeSession(db, synced) });
  }));

  router.post('/game/session/:sessionId/abandon', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const row = await db
      .prepare('SELECT * FROM game_sessions WHERE id = ? AND player_id = ?')
      .get<DbGameSessionRow>(req.params.sessionId, authReq.player.id);

    if (!row) {
      res.status(404).json({ error: 'Game session not found.' });
      return;
    }

    if (row.status === 'active') {
      const now = Date.now();
      const elapsed = Math.max(0, now - row.started_at);
      await db.prepare(
        `UPDATE game_sessions
         SET status = 'abandoned', completed_at = ?, elapsed_time_ms = ?, loss_reason = 'abandoned'
         WHERE id = ?`
      ).run(now, elapsed, row.id);

      if (row.attempts_used > 0) {
        await db.prepare(
          `UPDATE player_statistics
           SET games_played = games_played + 1, updated_at = CURRENT_TIMESTAMP
           WHERE player_id = ?`
        ).run(authReq.player.id);
      }
    }

    const updated = await db
      .prepare('SELECT * FROM game_sessions WHERE id = ?')
      .get<DbGameSessionRow>(row.id);

    if (!updated) {
      throw new Error('Failed to reload the game session after abandoning it.');
    }

    res.json({ session: await sanitizeSession(db, updated) });
  }));

  router.post('/game/session/:sessionId/finish', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const row = await db
      .prepare('SELECT * FROM game_sessions WHERE id = ? AND player_id = ?')
      .get<DbGameSessionRow>(req.params.sessionId, authReq.player.id);

    if (!row) {
      res.status(404).json({ error: 'Game session not found.' });
      return;
    }

    // Server-authoritative check: clients cannot force a win or custom score
    const synced = await synchronizeActiveTimeout(db, row);
    res.json({ session: await sanitizeSession(db, synced) });
  }));

  router.get('/game/history', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const limitParam = Number(req.query.limit ?? 20);
    const limit = Number.isFinite(limitParam) ? Math.min(50, Math.max(1, Math.floor(limitParam))) : 20;

    const rows = await db
      .prepare(
        `SELECT * FROM game_sessions
         WHERE player_id = ? AND status != 'active'
         ORDER BY COALESCE(completed_at, started_at) DESC
         LIMIT ?`
      )
      .all<DbGameSessionRow>(authReq.player.id, limit);

    const history = rows.map((row) => ({
      id: row.id,
      difficulty: row.difficulty,
      numberRangeMin: row.number_range_min,
      numberRangeMax: row.number_range_max,
      status: row.status,
      attemptsUsed: row.attempts_used,
      attemptsLimit: row.attempts_limit,
      hintsUsed: row.hints_used,
      elapsedTimeMs: row.elapsed_time_ms,
      score: row.score,
      performanceRating: row.performance_rating,
      celebrationLevel: row.celebration_level,
      secretNumber: row.secret_number,
      startedAt: row.started_at,
      completedAt: row.completed_at,
    }));

    res.json({ history });
  }));

  router.delete('/game/history', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    if (req.body?.confirm !== true) {
      res.status(400).json({ error: 'Explicit confirmation is required to clear game history.' });
      return;
    }

    await db.prepare(`DELETE FROM game_sessions WHERE player_id = ? AND status != 'active'`).run(
      authReq.player.id
    );
    res.json({ cleared: true });
  }));

  // --- Statistics & Achievements ---
  router.get('/statistics', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const statistics = await getPlayerStatistics(db, authReq.player.id);

    const recentRows = await db
      .prepare(
        `SELECT id, difficulty, status, attempts_used, hints_used, elapsed_time_ms, score,
                performance_rating, celebration_level, secret_number, completed_at, started_at
         FROM game_sessions
         WHERE player_id = ? AND status != 'active'
         ORDER BY COALESCE(completed_at, started_at) DESC
         LIMIT 12`
      )
      .all<{
      id: string;
      difficulty: Difficulty;
      status: GameStatus;
      attempts_used: number;
      hints_used: number;
      elapsed_time_ms: number;
      score: number;
      performance_rating: string | null;
      celebration_level: string | null;
      secret_number: number;
      completed_at: number | null;
      started_at: number;
    }>(authReq.player.id);

    res.json({
      statistics,
      recentGames: recentRows.map((r) => ({
        id: r.id,
        difficulty: r.difficulty,
        status: r.status,
        attemptsUsed: r.attempts_used,
        hintsUsed: r.hints_used,
        elapsedTimeMs: r.elapsed_time_ms,
        score: r.score,
        performanceRating: r.performance_rating,
        celebrationLevel: r.celebration_level,
        secretNumber: r.secret_number,
        completedAt: r.completed_at ?? r.started_at,
      })),
    });
  }));

  router.post('/statistics/reset', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    if (req.body?.confirm !== true) {
      res.status(400).json({ error: 'Explicit confirmation is required to reset statistics.' });
      return;
    }

    await db.prepare(
      `UPDATE player_statistics
       SET games_played = 0, games_won = 0, total_guesses = 0, total_win_guesses = 0,
           best_score = 0, best_time_ms = NULL, highest_difficulty_won = NULL,
           wins_easy = 0, wins_medium = 0, wins_hard = 0, wins_extreme = 0,
           updated_at = CURRENT_TIMESTAMP
       WHERE player_id = ?`
    ).run(authReq.player.id);

    await db.prepare('DELETE FROM player_achievements WHERE player_id = ?').run(authReq.player.id);
    await db.prepare(`DELETE FROM game_sessions WHERE player_id = ? AND status != 'active'`).run(
      authReq.player.id
    );

    res.json({
      reset: true,
      statistics: await getPlayerStatistics(db, authReq.player.id),
      achievements: await getPlayerAchievements(db, authReq.player.id),
    });
  }));

  router.get('/achievements', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    res.json({ achievements: await getPlayerAchievements(db, authReq.player.id) });
  }));

  // --- Settings & Preferences ---
  router.get('/settings', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    res.json({ preferences: await getPlayerPreferences(db, authReq.player.id) });
  }));

  router.put('/settings', asyncRoute(async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const current = await getPlayerPreferences(db, authReq.player.id);

    const theme =
      typeof req.body?.theme === 'string' && VALID_THEMES.has(req.body.theme as ThemeId)
        ? (req.body.theme as ThemeId)
        : current.theme;
    const soundEnabled =
      typeof req.body?.soundEnabled === 'boolean' ? req.body.soundEnabled : current.soundEnabled;
    const animationsEnabled =
      typeof req.body?.animationsEnabled === 'boolean'
        ? req.body.animationsEnabled
        : current.animationsEnabled;
    const reducedMotion =
      typeof req.body?.reducedMotion === 'boolean' ? req.body.reducedMotion : current.reducedMotion;

    await db.prepare(
      `UPDATE player_preferences
       SET theme = ?, sound_enabled = ?, animations_enabled = ?, reduced_motion = ?, updated_at = CURRENT_TIMESTAMP
       WHERE player_id = ?`
    ).run(
      theme,
      soundEnabled ? 1 : 0,
      animationsEnabled ? 1 : 0,
      reducedMotion ? 1 : 0,
      authReq.player.id
    );

    res.json({
      preferences: {
        theme,
        soundEnabled,
        animationsEnabled,
        reducedMotion,
      },
    });
  }));

  return router;
}
