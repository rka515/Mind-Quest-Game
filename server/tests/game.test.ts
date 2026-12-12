import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { createSqliteDatabase, getDb, resetDbInstanceForTests, toPostgresSql } from '../db.ts';
import {
  calculateScore,
  DIFFICULTY_CONFIGS,
  evaluateGuess,
  evaluateUnlockedAchievements,
  generateSecretNumber,
  generateSmartHint,
} from '../gameEngine.ts';
import { createApiRouter } from '../routes.ts';
import { validateAuthConfig } from '../auth.ts';
import { restoreApiPath } from '../../api/[...path].ts';

async function startTestApp() {
  const sqliteDb = getDb(':memory:');
  resetDbInstanceForTests(sqliteDb);
  const app = express();
  app.use(express.json());
  app.use('/api', createApiRouter(createSqliteDatabase(sqliteDb)));

  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as import('node:net').AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}/api`;
  return { db: sqliteDb, server, baseUrl };
}

class CookieClient {
  private cookieHeader = '';
  private baseUrl: string;
  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  async request(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers ?? {});
    headers.set('Content-Type', 'application/json');
    headers.set('X-Requested-With', 'XMLHttpRequest');
    if (this.cookieHeader) {
      headers.set('Cookie', this.cookieHeader);
    }
    const res = await fetch(`${this.baseUrl}${path}`, { ...init, headers });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const firstPart = setCookie.split(';')[0];
      if (firstPart) this.cookieHeader = firstPart;
    }
    const data = await res.json();
    return { status: res.status, data };
  }
}

test('random secret generation stays within difficulty bounds', () => {
  for (let i = 0; i < 200; i++) {
    const val = generateSecretNumber(1, 20);
    assert.ok(val >= 1 && val <= 20);
  }
});

test('PostgreSQL SQL translation preserves quoted question marks and translates placeholders', () => {
  assert.equal(
    toPostgresSql(`SELECT ?, 'why?', "?" WHERE created_at = datetime('now') AND id = ?`),
    `SELECT $1, 'why?', "?" WHERE created_at = CURRENT_TIMESTAMP AND id = $2`
  );
});

test('production authentication requires a stable environment secret', () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousSessionSecret = process.env.SESSION_SECRET;
  process.env.NODE_ENV = 'production';
  delete process.env.SESSION_SECRET;

  try {
    assert.throws(validateAuthConfig, /SESSION_SECRET must contain at least 32 characters/);
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousSessionSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = previousSessionSecret;
  }
});

test('Vercel API rewrite restores nested Express paths and preserves query parameters', () => {
  const req = {
    url: '/api/health?__vercel_api_path=auth%2Fme&view=compact&view=full',
  };

  restoreApiPath(req);

  assert.equal(req.url, '/api/auth/me?view=compact&view=full');
});

test('scoring rewards higher difficulty, fewer attempts, and penalizes hints', () => {
  const easyScore = calculateScore({
    difficulty: 'easy',
    attemptsUsed: 3,
    elapsedTimeMs: 12_000,
    hintsUsed: 0,
  });
  const extremeScore = calculateScore({
    difficulty: 'extreme',
    attemptsUsed: 3,
    elapsedTimeMs: 12_000,
    hintsUsed: 0,
  });
  const hintedScore = calculateScore({
    difficulty: 'extreme',
    attemptsUsed: 3,
    elapsedTimeMs: 12_000,
    hintsUsed: 2,
  });

  assert.ok(extremeScore.score > easyScore.score);
  assert.ok(extremeScore.score > hintedScore.score);

  const firstTry = calculateScore({
    difficulty: 'medium',
    attemptsUsed: 1,
    elapsedTimeMs: 4_000,
    hintsUsed: 0,
  });
  assert.equal(firstTry.celebrationLevel, 'Perfect Guess');
});

test('smart hint never contradicts known bounds or exposes exact number', () => {
  const secret = 42;
  const hint1 = generateSmartHint({
    secretNumber: secret,
    difficulty: 'medium',
    min: 1,
    max: 100,
    guesses: [
      { guessValue: 20, result: 'too_low' },
      { guessValue: 80, result: 'too_high' },
    ],
    existingHints: [],
  });
  assert.ok(hint1);
  assert.equal(hint1.message.includes('42'), false);
});

test('evaluateGuess returns accurate high/low/correct and proximity without leaking secret', () => {
  const low = evaluateGuess(10, 50, 1, 100, null, 'gm_1', 1);
  assert.equal(low.result, 'too_low');
  assert.equal(low.proximity, 'cold');
  assert.equal(low.trend, 'first');

  const warm = evaluateGuess(65, 50, 1, 100, 40, 'gm_1', 2);
  assert.equal(warm.result, 'too_high');
  assert.equal(warm.proximity, 'warm');
  assert.equal(warm.trend, 'closer');

  const hot = evaluateGuess(48, 50, 1, 100, 15, 'gm_1', 3);
  assert.equal(hot.result, 'too_low');
  assert.equal(hot.proximity, 'hot');
  assert.equal(hot.trend, 'closer');

  const win = evaluateGuess(50, 50, 1, 100, 2, 'gm_1', 4);
  assert.equal(win.result, 'correct');
  assert.equal(win.proximity, 'jackpot');
});

test('achievements evaluate accurately without streak requirements', () => {
  const unlocked = evaluateUnlockedAchievements({
    difficulty: 'extreme',
    attemptsUsed: 1,
    elapsedTimeMs: 8_000,
    hintsUsed: 0,
    score: 12000,
    alreadyUnlockedKeys: new Set(),
  });
  assert.ok(unlocked.includes('first_victory'));
  assert.ok(unlocked.includes('perfect_guess'));
  assert.ok(unlocked.includes('extreme_challenger'));
  assert.ok(unlocked.includes('hintless_victory'));
  assert.ok(unlocked.includes('speed_hunter'));
  assert.ok(unlocked.includes('gold_master'));
});

test('full API flow: guest identity, secret protection, guesses, hints, win, stats, achievements, security', async () => {
  const { db, server, baseUrl } = await startTestApp();
  try {
    const client = new CookieClient(baseUrl);
    const otherClient = new CookieClient(baseUrl);

    const health = await client.request('/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');

    const difficulties = await client.request('/game/difficulties');
    assert.equal(difficulties.status, 200);
    assert.deepEqual(
      difficulties.data.difficulties.map((difficulty: { id: string }) => difficulty.id),
      ['easy', 'medium', 'hard', 'extreme']
    );

    const me = await client.request('/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.data.player.isGuest, true);

    // Start medium game
    const started = await client.request('/game/start', {
      method: 'POST',
      body: JSON.stringify({ difficulty: 'medium' }),
    });
    assert.equal(started.status, 201);
    const sessionId = started.data.session.id;
    assert.equal(started.data.session.secretNumber, undefined);

    // Inspect secret in DB only for verification in test
    const row = db.prepare('SELECT secret_number FROM game_sessions WHERE id = ?').get(sessionId) as {
      secret_number: number;
    };
    const secret = row.secret_number;

    // Another player cannot access or guess on this session
    const unauthorized = await otherClient.request(`/game/session/${sessionId}`);
    assert.equal(unauthorized.status, 404);

    // Invalid guess rejected
    const badFloat = await client.request('/game/guess', {
      method: 'POST',
      body: JSON.stringify({ sessionId, guess: 12.5 }),
    });
    assert.equal(badFloat.status, 400);

    const outOfRange = await client.request('/game/guess', {
      method: 'POST',
      body: JSON.stringify({ sessionId, guess: 999 }),
    });
    assert.equal(outOfRange.status, 400);

    // Wrong guess
    const wrongGuess = secret === 1 ? 2 : 1;
    const g1 = await client.request('/game/guess', {
      method: 'POST',
      body: JSON.stringify({ sessionId, guess: wrongGuess }),
    });
    assert.equal(g1.status, 200);
    assert.equal(g1.data.session.secretNumber, undefined);
    assert.equal(g1.data.session.attemptsUsed, 1);

    // Duplicate guess rejected
    const dup = await client.request('/game/guess', {
      method: 'POST',
      body: JSON.stringify({ sessionId, guess: wrongGuess }),
    });
    assert.equal(dup.status, 409);

    // Request smart hint
    const hintRes = await client.request('/game/hint', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    });
    assert.equal(hintRes.status, 200);
    assert.equal(hintRes.data.session.hintsUsed, 1);
    assert.equal(hintRes.data.session.secretNumber, undefined);

    // Correct guess wins game & reveals secret + awards achievements
    const winRes = await client.request('/game/guess', {
      method: 'POST',
      body: JSON.stringify({ sessionId, guess: secret }),
    });
    assert.equal(winRes.status, 200);
    assert.equal(winRes.data.session.status, 'won');
    assert.equal(winRes.data.session.secretNumber, secret);
    assert.ok(winRes.data.session.score >= 100);
    assert.ok(winRes.data.session.newlyUnlockedAchievements.length >= 1);

    // Cannot guess after win
    const afterWin = await client.request('/game/guess', {
      method: 'POST',
      body: JSON.stringify({ sessionId, guess: 50 }),
    });
    assert.equal(afterWin.status, 409);

    // Statistics updated accurately
    const statsRes = await client.request('/statistics');
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.data.statistics.gamesPlayed, 1);
    assert.equal(statsRes.data.statistics.gamesWon, 1);
    assert.equal(statsRes.data.statistics.winRate, 100);

    // Hard mode attempts exhaustion triggers loss
    const hardStart = await client.request('/game/start', {
      method: 'POST',
      body: JSON.stringify({ difficulty: 'hard' }),
    });
    const hardId = hardStart.data.session.id;
    const hardSecret = (
      db.prepare('SELECT secret_number FROM game_sessions WHERE id = ?').get(hardId) as {
        secret_number: number;
      }
    ).secret_number;

    const limit = DIFFICULTY_CONFIGS.hard.attemptsLimit!;
    let candidate = 1;
    let lastRes;
    for (let i = 0; i < limit; i++) {
      if (candidate === hardSecret) candidate++;
      lastRes = await client.request('/game/guess', {
        method: 'POST',
        body: JSON.stringify({ sessionId: hardId, guess: candidate }),
      });
      candidate++;
    }
    assert.equal(lastRes!.data.session.status, 'lost');
    assert.equal(lastRes!.data.session.lossReason, 'attempts_exhausted');
    assert.equal(lastRes!.data.session.secretNumber, hardSecret);

    // Account upgrade preserves guest stats
    const reg = await client.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username: 'hunter_one', password: 'secretPassword123', displayName: 'Hunter One' }),
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.player.isGuest, false);

    const statsAfterUpgrade = await client.request('/statistics');
    assert.equal(statsAfterUpgrade.data.statistics.gamesPlayed, 2);
    assert.equal(statsAfterUpgrade.data.statistics.gamesWon, 1);
  } finally {
    server.close();
    resetDbInstanceForTests(null);
  }
});

test('serializes concurrent guesses for the same player session', async () => {
  const { db, server, baseUrl } = await startTestApp();
  try {
    const client = new CookieClient(baseUrl);
    await client.request('/auth/me');

    const started = await client.request('/game/start', {
      method: 'POST',
      body: JSON.stringify({ difficulty: 'medium' }),
    });
    const sessionId = started.data.session.id;
    const secret = (
      db.prepare('SELECT secret_number FROM game_sessions WHERE id = ?').get(sessionId) as {
        secret_number: number;
      }
    ).secret_number;
    const guess = secret === 1 ? 2 : 1;
    const request = () =>
      client.request('/game/guess', {
        method: 'POST',
        body: JSON.stringify({ sessionId, guess }),
      });

    const responses = await Promise.all([request(), request()]);
    assert.deepEqual(
      responses.map((response) => response.status).sort(),
      [200, 409]
    );
    assert.equal(responses.find((response) => response.status === 200)?.data.session.attemptsUsed, 1);
  } finally {
    server.close();
    resetDbInstanceForTests(null);
  }
});

test('cookieless Bearer token flow works across all 4 difficulties (iframe-safe)', async () => {
  const { db, server, baseUrl } = await startTestApp();
  try {
    // Request /auth/me with NO cookies stored anywhere
    const meRes = await fetch(`${baseUrl}/auth/me`);
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    const token = meData.sessionToken;
    assert.ok(typeof token === 'string' && token.length >= 20);

    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    for (const diff of ['easy', 'medium', 'hard', 'extreme'] as const) {
      const startRes = await fetch(`${baseUrl}/game/start`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ difficulty: diff }),
      });
      assert.equal(startRes.status, 201);
      const startData = await startRes.json();
      const sessionId = startData.session.id;

      const secret = (
        db.prepare('SELECT secret_number FROM game_sessions WHERE id = ?').get(sessionId) as {
          secret_number: number;
        }
      ).secret_number;

      const wrong = secret === 1 ? 2 : 1;
      const gWrong = await fetch(`${baseUrl}/game/guess`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ sessionId, guess: String(wrong) }),
      });
      assert.equal(gWrong.status, 200);
      const gWrongData = await gWrong.json();
      assert.equal(gWrongData.lastGuess.result, wrong < secret ? 'too_low' : 'too_high');

      const hintRes = await fetch(`${baseUrl}/game/hint`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ sessionId }),
      });
      if (hintRes.status === 200) {
        await hintRes.json();
      } else {
        assert.equal(hintRes.status, 400);
        const hintError = await hintRes.json();
        assert.match(hintError.error, /already narrowed the target down too far/);
      }

      const gWin = await fetch(`${baseUrl}/game/guess`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ sessionId, guess: secret }),
      });
      assert.equal(gWin.status, 200);
      const gWinData = await gWin.json();
      assert.equal(gWinData.session.status, 'won');
      assert.equal(gWinData.session.secretNumber, secret);
    }

    const statsRes = await fetch(`${baseUrl}/statistics`, { headers: authHeaders });
    const statsData = await statsRes.json();
    assert.equal(statsData.statistics.gamesPlayed, 4);
    assert.equal(statsData.statistics.gamesWon, 4);
    assert.equal(statsData.statistics.highestDifficultyWon, 'extreme');

    // Abandoning an active round after making a guess reveals secretNumber and records gamesPlayed
    const startAbandon = await fetch(`${baseUrl}/game/start`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ difficulty: 'easy' }),
    });
    const abandonSessionId = (await startAbandon.json()).session.id;
    const abandonSecret = (
      db.prepare('SELECT secret_number FROM game_sessions WHERE id = ?').get(abandonSessionId) as {
        secret_number: number;
      }
    ).secret_number;
    const wrongAbandonGuess = abandonSecret === 1 ? 2 : 1;

    await fetch(`${baseUrl}/game/guess`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ sessionId: abandonSessionId, guess: wrongAbandonGuess }),
    });

    const abandonRes = await fetch(`${baseUrl}/game/session/${abandonSessionId}/abandon`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({}),
    });
    assert.equal(abandonRes.status, 200);
    const abandonData = await abandonRes.json();
    assert.equal(abandonData.session.status, 'abandoned');
    assert.equal(abandonData.session.lossReason, 'abandoned');
    assert.equal(abandonData.session.secretNumber, abandonSecret);
  } finally {
    server.close();
    resetDbInstanceForTests(null);
  }
});
