import type { Difficulty, DifficultyConfig } from '../types/game';

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  easy: {
    id: 'easy',
    name: 'Easy',
    min: 1,
    max: 20,
    attemptsLimit: null,
    timerEnabled: true,
    timeLimitMs: null,
    hintsLimit: 3,
    baseScore: 500,
    badgeText: 'Beginner',
    description: 'Gentle 1–20 hunt with unlimited attempts and relaxed pacing.',
  },
  medium: {
    id: 'medium',
    name: 'Medium',
    min: 1,
    max: 100,
    attemptsLimit: null,
    timerEnabled: true,
    timeLimitMs: null,
    hintsLimit: 4,
    baseScore: 1200,
    badgeText: 'Balanced',
    description: 'Classic 1–100 treasure hunt with unlimited guesses and speed scoring.',
  },
  hard: {
    id: 'hard',
    name: 'Hard',
    min: 1,
    max: 500,
    attemptsLimit: 10,
    timerEnabled: true,
    timeLimitMs: 180_000,
    hintsLimit: 4,
    baseScore: 2800,
    badgeText: 'Tactical',
    description: '10 attempts and a 3:00 clock across a 1–500 vault.',
  },
  extreme: {
    id: 'extreme',
    name: 'Extreme',
    min: 1,
    max: 1000,
    attemptsLimit: 10,
    timerEnabled: true,
    timeLimitMs: 150_000,
    hintsLimit: 3,
    baseScore: 5500,
    badgeText: 'Master',
    description: 'High-stakes 1–1,000 hunt with 10 attempts, 2:30 clock, and cryptic hints.',
  },
};

export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatReadableDuration(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds}s`;
  return `${minutes}m ${seconds}s`;
}

export function formatDateShort(epochOrIso: number | string | null): string {
  if (!epochOrIso) return '—';
  const date = typeof epochOrIso === 'number' ? new Date(epochOrIso) : new Date(epochOrIso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function getDifficultyLabel(diff: Difficulty | null): string {
  if (!diff) return 'None yet';
  return DIFFICULTIES[diff]?.name ?? diff;
}
