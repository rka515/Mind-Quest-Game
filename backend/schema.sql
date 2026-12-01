-- PostgreSQL Schema Reference for MindQuest — The Secret Hunt
-- Mirrors the relational schema used by the runtime SQLite database.

CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT 'Treasure Hunter',
  username TEXT UNIQUE,
  password_hash TEXT,
  is_guest BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS player_sessions (
  token_hash TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS game_sessions (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard', 'extreme')),
  number_range_min INTEGER NOT NULL,
  number_range_max INTEGER NOT NULL,
  secret_number INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'won', 'lost', 'abandoned')),
  attempts_used INTEGER NOT NULL DEFAULT 0,
  attempts_limit INTEGER,
  hints_used INTEGER NOT NULL DEFAULT 0,
  hints_limit INTEGER NOT NULL DEFAULT 3,
  hints_history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at BIGINT NOT NULL,
  completed_at BIGINT,
  elapsed_time_ms BIGINT NOT NULL DEFAULT 0,
  time_limit_ms BIGINT,
  score INTEGER NOT NULL DEFAULT 0,
  performance_rating TEXT,
  celebration_level TEXT,
  loss_reason TEXT
);

CREATE TABLE IF NOT EXISTS guesses (
  id BIGSERIAL PRIMARY KEY,
  game_session_id TEXT NOT NULL REFERENCES game_sessions(id) ON DELETE CASCADE,
  guess_value INTEGER NOT NULL,
  result TEXT NOT NULL CHECK (result IN ('too_low', 'too_high', 'correct')),
  proximity TEXT NOT NULL CHECK (proximity IN ('cold', 'warm', 'hot', 'jackpot')),
  trend TEXT NOT NULL CHECK (trend IN ('closer', 'further', 'same', 'first')),
  radar_ring INTEGER NOT NULL,
  angle_deg INTEGER NOT NULL,
  sequence_number INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (game_session_id, guess_value)
);

CREATE TABLE IF NOT EXISTS achievements (
  id SERIAL PRIMARY KEY,
  achievement_key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT NOT NULL,
  unlock_condition TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS player_achievements (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  achievement_id INTEGER NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  game_session_id TEXT REFERENCES game_sessions(id) ON DELETE SET NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (player_id, achievement_id)
);

CREATE TABLE IF NOT EXISTS player_statistics (
  player_id TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  games_played INTEGER NOT NULL DEFAULT 0,
  games_won INTEGER NOT NULL DEFAULT 0,
  total_guesses INTEGER NOT NULL DEFAULT 0,
  total_win_guesses INTEGER NOT NULL DEFAULT 0,
  best_score INTEGER NOT NULL DEFAULT 0,
  best_time_ms BIGINT,
  highest_difficulty_won TEXT,
  wins_easy INTEGER NOT NULL DEFAULT 0,
  wins_medium INTEGER NOT NULL DEFAULT 0,
  wins_hard INTEGER NOT NULL DEFAULT 0,
  wins_extreme INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS player_preferences (
  player_id TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'golden-night' CHECK (theme IN ('golden-night', 'ember', 'midnight-gold')),
  sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  animations_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  reduced_motion BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_game_sessions_player_status ON game_sessions(player_id, status);
CREATE INDEX IF NOT EXISTS idx_game_sessions_player_started ON game_sessions(player_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_guesses_session_seq ON guesses(game_session_id, sequence_number ASC);
CREATE INDEX IF NOT EXISTS idx_player_sessions_player ON player_sessions(player_id);
