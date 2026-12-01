import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Pool, types } from 'pg';
import type { SQLInputValue } from 'node:sqlite';

export interface DatabaseStatement {
  get<T extends object>(...values: unknown[]): Promise<T | undefined>;
  all<T extends object>(...values: unknown[]): Promise<T[]>;
  run(...values: unknown[]): Promise<void>;
}

export interface Database {
  prepare(sql: string): DatabaseStatement;
}

class SqliteDatabase implements Database {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  prepare(sql: string): DatabaseStatement {
    const statement = this.db.prepare(sql);
    return {
      get: async <T extends object>(...values: unknown[]) =>
        statement.get(...(values as SQLInputValue[])) as T | undefined,
      all: async <T extends object>(...values: unknown[]) =>
        statement.all(...(values as SQLInputValue[])) as T[],
      run: async (...values: unknown[]) => {
        statement.run(...(values as SQLInputValue[]));
      },
    };
  }
}

export function createSqliteDatabase(db: DatabaseSync): Database {
  return new SqliteDatabase(db);
}

class PostgresDatabase implements Database {
  private readonly pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  prepare(sql: string): DatabaseStatement {
    const postgresSql = toPostgresSql(sql);
    return {
      get: async <T extends object>(...values: unknown[]) => {
        const result = await this.pool.query(postgresSql, values);
        return normalizeRow(result.rows[0]) as T | undefined;
      },
      all: async <T extends object>(...values: unknown[]) => {
        const result = await this.pool.query(postgresSql, values);
        return result.rows.map((row) => normalizeRow(row) as T);
      },
      run: async (...values: unknown[]) => {
        await this.pool.query(postgresSql, values);
      },
    };
  }
}

export function toPostgresSql(sql: string): string {
  let output = '';
  let parameterIndex = 0;
  let quote: "'" | '"' | null = null;

  for (let index = 0; index < sql.length; index += 1) {
    const character = sql[index];
    if (quote) {
      output += character;
      if (character === quote) {
        if (sql[index + 1] === quote) {
          output += sql[index + 1];
          index += 1;
        } else {
          quote = null;
        }
      }
    } else if (character === "'" || character === '"') {
      quote = character;
      output += character;
    } else if (character === '?') {
      parameterIndex += 1;
      output += `$${parameterIndex}`;
    } else {
      output += character;
    }
  }

  return output.replace(/datetime\('now'\)/gi, 'CURRENT_TIMESTAMP');
}

function normalizeRow(row: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!row) return undefined;
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      value instanceof Date ? value.toISOString() : value,
    ])
  );
}

export async function getDatabase(): Promise<Database> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('DATABASE_URL must be configured in production.');
    }
    return new SqliteDatabase(getDb());
  }

  types.setTypeParser(20, (value) => Number(value));
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 5,
    ssl: { rejectUnauthorized: true },
  });

  try {
    await pool.query('SELECT 1');
    const schema = fs.readFileSync(path.resolve(process.cwd(), 'backend/schema.sql'), 'utf8');
    await pool.query(schema);
    await seedPostgresAchievements(pool);
    return new PostgresDatabase(pool);
  } catch (error) {
    await pool.end();
    throw error;
  }
}

async function seedPostgresAchievements(pool: Pool): Promise<void> {
  for (const item of ACHIEVEMENT_DEFINITIONS) {
    await pool.query(
      `INSERT INTO achievements (achievement_key, title, description, icon, unlock_condition)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (achievement_key) DO UPDATE SET
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         icon = EXCLUDED.icon,
         unlock_condition = EXCLUDED.unlock_condition`,
      [item.key, item.title, item.description, item.icon, item.unlockCondition]
    );
  }
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(DATA_DIR, 'mindquest.db');

let dbInstance: DatabaseSync | null = null;

export const ACHIEVEMENT_DEFINITIONS = [
  {
    key: 'first_victory',
    title: 'First Victory',
    description: 'Uncover the secret number and win your very first expedition.',
    icon: 'trophy',
    unlockCondition: 'Win 1 game on any difficulty',
  },
  {
    key: 'lucky_explorer',
    title: 'Lucky Explorer',
    description: 'Master the fundamentals by solving a hunt on Easy or Medium.',
    icon: 'compass',
    unlockCondition: 'Win a game on Easy or Medium',
  },
  {
    key: 'sharp_mind',
    title: 'Sharp Mind',
    description: 'Lock onto the target in 5 or fewer guesses on Medium, Hard, or Extreme.',
    icon: 'zap',
    unlockCondition: 'Win in ≤ 5 guesses (Medium+)',
  },
  {
    key: 'gold_master',
    title: 'Gold Master',
    description: 'Achieve an extraordinary single-hunt score of 3,000 points or higher.',
    icon: 'crown',
    unlockCondition: 'Score ≥ 3,000 in one game',
  },
  {
    key: 'speed_hunter',
    title: 'Speed Hunter',
    description: 'Crack a Medium, Hard, or Extreme code in under 30 seconds.',
    icon: 'timer',
    unlockCondition: 'Win Medium+ in under 30s',
  },
  {
    key: 'perfect_guess',
    title: 'Perfect Guess',
    description: 'Strike gold on the very first attempt—pure intuition or legendary luck.',
    icon: 'sparkles',
    unlockCondition: 'Win on your 1st guess',
  },
  {
    key: 'hard_mode_winner',
    title: 'Hard Mode Winner',
    description: 'Conquer the 1–500 vault within the attempt and time limits.',
    icon: 'shield',
    unlockCondition: 'Win a game on Hard difficulty',
  },
  {
    key: 'extreme_challenger',
    title: 'Extreme Challenger',
    description: 'Outsmart Nox in the unforgiving 1–1,000 Extreme arena.',
    icon: 'flame',
    unlockCondition: 'Win a game on Extreme difficulty',
  },
  {
    key: 'hintless_victory',
    title: 'Hintless Victory',
    description: 'Solve a complete hunt relying purely on radar and logic with zero hints.',
    icon: 'eye',
    unlockCondition: 'Win a game with 0 hints used',
  },
] as const;

export function getDb(customPath?: string): DatabaseSync {
  if (dbInstance && !customPath) {
    return dbInstance;
  }

  const targetPath = customPath ?? DB_PATH;
  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  initializeSchema(db);
  seedAchievements(db);

  if (!customPath) {
    dbInstance = db;
  }
  return db;
}

export function resetDbInstanceForTests(db: DatabaseSync | null): void {
  dbInstance = db;
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL DEFAULT 'Treasure Hunter',
      username TEXT UNIQUE,
      password_hash TEXT,
      is_guest INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS player_sessions (
      token_hash TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS game_sessions (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard', 'extreme')),
      number_range_min INTEGER NOT NULL,
      number_range_max INTEGER NOT NULL,
      secret_number INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active', 'won', 'lost', 'abandoned')),
      attempts_used INTEGER NOT NULL DEFAULT 0,
      attempts_limit INTEGER,
      hints_used INTEGER NOT NULL DEFAULT 0,
      hints_limit INTEGER NOT NULL DEFAULT 3,
      hints_history_json TEXT NOT NULL DEFAULT '[]',
      started_at INTEGER NOT NULL,
      completed_at INTEGER,
      elapsed_time_ms INTEGER NOT NULL DEFAULT 0,
      time_limit_ms INTEGER,
      score INTEGER NOT NULL DEFAULT 0,
      performance_rating TEXT,
      celebration_level TEXT,
      loss_reason TEXT,
      FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS guesses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_session_id TEXT NOT NULL,
      guess_value INTEGER NOT NULL,
      result TEXT NOT NULL CHECK (result IN ('too_low', 'too_high', 'correct')),
      proximity TEXT NOT NULL CHECK (proximity IN ('cold', 'warm', 'hot', 'jackpot')),
      trend TEXT NOT NULL CHECK (trend IN ('closer', 'further', 'same', 'first')),
      radar_ring INTEGER NOT NULL,
      angle_deg INTEGER NOT NULL,
      sequence_number INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (game_session_id, guess_value),
      FOREIGN KEY (game_session_id) REFERENCES game_sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      achievement_key TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL,
      unlock_condition TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS player_achievements (
      player_id TEXT NOT NULL,
      achievement_id INTEGER NOT NULL,
      game_session_id TEXT,
      unlocked_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (player_id, achievement_id),
      FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE,
      FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE,
      FOREIGN KEY (game_session_id) REFERENCES game_sessions(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS player_statistics (
      player_id TEXT PRIMARY KEY,
      games_played INTEGER NOT NULL DEFAULT 0,
      games_won INTEGER NOT NULL DEFAULT 0,
      total_guesses INTEGER NOT NULL DEFAULT 0,
      total_win_guesses INTEGER NOT NULL DEFAULT 0,
      best_score INTEGER NOT NULL DEFAULT 0,
      best_time_ms INTEGER,
      highest_difficulty_won TEXT,
      wins_easy INTEGER NOT NULL DEFAULT 0,
      wins_medium INTEGER NOT NULL DEFAULT 0,
      wins_hard INTEGER NOT NULL DEFAULT 0,
      wins_extreme INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS player_preferences (
      player_id TEXT PRIMARY KEY,
      theme TEXT NOT NULL DEFAULT 'golden-night' CHECK (theme IN ('golden-night', 'ember', 'midnight-gold')),
      sound_enabled INTEGER NOT NULL DEFAULT 1,
      animations_enabled INTEGER NOT NULL DEFAULT 1,
      reduced_motion INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_game_sessions_player_status ON game_sessions(player_id, status);
    CREATE INDEX IF NOT EXISTS idx_game_sessions_player_started ON game_sessions(player_id, started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_guesses_session_seq ON guesses(game_session_id, sequence_number ASC);
    CREATE INDEX IF NOT EXISTS idx_player_sessions_player ON player_sessions(player_id);
  `);
}

function seedAchievements(db: DatabaseSync): void {
  const upsert = db.prepare(`
    INSERT INTO achievements (achievement_key, title, description, icon, unlock_condition)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(achievement_key) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      icon = excluded.icon,
      unlock_condition = excluded.unlock_condition
  `);

  for (const item of ACHIEVEMENT_DEFINITIONS) {
    upsert.run(item.key, item.title, item.description, item.icon, item.unlockCondition);
  }
}
