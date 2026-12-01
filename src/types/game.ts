export type Difficulty = 'easy' | 'medium' | 'hard' | 'extreme';
export type GameStatus = 'active' | 'won' | 'lost' | 'abandoned';
export type GuessResult = 'too_low' | 'too_high' | 'correct';
export type ProximityCategory = 'cold' | 'warm' | 'hot' | 'jackpot';
export type ProximityTrend = 'closer' | 'further' | 'same' | 'first';
export type ThemeId = 'golden-night' | 'ember' | 'midnight-gold';

export type ScreenId =
  | 'home'
  | 'game'
  | 'statistics'
  | 'achievements'
  | 'how_to_play'
  | 'settings';

export interface DifficultyConfig {
  id: Difficulty;
  name: string;
  min: number;
  max: number;
  attemptsLimit: number | null;
  timerEnabled: boolean;
  timeLimitMs: number | null;
  hintsLimit: number;
  baseScore: number;
  badgeText: string;
  description: string;
}

export interface GuessRecord {
  id: number;
  guessValue: number;
  result: GuessResult;
  proximity: ProximityCategory;
  trend: ProximityTrend;
  radarRing: number;
  angleDeg: number;
  sequenceNumber: number;
  createdAt: string;
}

export interface HintRecord {
  index: number;
  type: string;
  message: string;
  createdAt: string;
}

export interface UnlockedAchievement {
  key: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt: string;
}

export interface GameSession {
  id: string;
  difficulty: Difficulty;
  numberRangeMin: number;
  numberRangeMax: number;
  status: GameStatus;
  attemptsUsed: number;
  attemptsLimit: number | null;
  attemptsRemaining: number | null;
  hintsUsed: number;
  hintsLimit: number;
  hintsRemaining: number;
  hints: HintRecord[];
  startedAt: number;
  completedAt: number | null;
  elapsedTimeMs: number;
  timeLimitMs: number | null;
  remainingTimeMs: number | null;
  score: number;
  performanceRating: string | null;
  celebrationLevel: string | null;
  lossReason: string | null;
  guesses: GuessRecord[];
  secretNumber?: number;
  newlyUnlockedAchievements?: UnlockedAchievement[];
}

export interface PlayerProfile {
  id: string;
  displayName: string;
  username: string | null;
  isGuest: boolean;
  createdAt: string;
}

export interface PlayerPreferences {
  theme: ThemeId;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  reducedMotion: boolean;
}

export interface PlayerStatistics {
  gamesPlayed: number;
  gamesWon: number;
  winRate: number;
  totalGuesses: number;
  averageGuessesPerWin: number | null;
  bestTimeMs: number | null;
  bestScore: number;
  highestDifficultyWon: Difficulty | null;
  winsByDifficulty: Record<Difficulty, number>;
  achievementsUnlocked: number;
  achievementsTotal: number;
}

export interface RecentGameItem {
  id: string;
  difficulty: Difficulty;
  status: GameStatus;
  attemptsUsed: number;
  hintsUsed: number;
  elapsedTimeMs: number;
  score: number;
  performanceRating: string | null;
  celebrationLevel: string | null;
  secretNumber: number;
  completedAt: number;
}

export interface AchievementItem {
  id: number;
  key: string;
  title: string;
  description: string;
  icon: string;
  unlockCondition: string;
  unlocked: boolean;
  unlockedAt: string | null;
}
