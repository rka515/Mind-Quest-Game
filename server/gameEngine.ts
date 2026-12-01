import crypto from 'node:crypto';
import type {
  Difficulty,
  DifficultyConfig,
  GuessResult,
  HintRecord,
  ProximityCategory,
  ProximityTrend,
} from './types.ts';

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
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

export const DIFFICULTY_ORDER: Record<Difficulty, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
  extreme: 4,
};

export function generateSecretNumber(min: number, max: number): number {
  return crypto.randomInt(min, max + 1);
}

export function evaluateGuess(
  guess: number,
  secret: number,
  min: number,
  max: number,
  previousGuessDistance: number | null,
  sessionId: string,
  sequenceNumber: number
): {
  result: GuessResult;
  proximity: ProximityCategory;
  trend: ProximityTrend;
  radarRing: number;
  angleDeg: number;
} {
  const result: GuessResult =
    guess === secret ? 'correct' : guess < secret ? 'too_low' : 'too_high';

  const distance = Math.abs(guess - secret);
  const span = Math.max(1, max - min);
  const ratio = distance / span;

  let proximity: ProximityCategory;
  let radarRing: number;

  if (distance === 0) {
    proximity = 'jackpot';
    radarRing = 0;
  } else if (ratio <= 0.05 || (span <= 25 && distance <= 2)) {
    proximity = 'hot';
    radarRing = 1;
  } else if (ratio <= 0.18 || (span <= 25 && distance <= 5)) {
    proximity = 'warm';
    radarRing = 2;
  } else {
    proximity = 'cold';
    radarRing = 3;
  }

  let trend: ProximityTrend = 'first';
  if (previousGuessDistance !== null) {
    if (distance < previousGuessDistance) trend = 'closer';
    else if (distance > previousGuessDistance) trend = 'further';
    else trend = 'same';
  }

  // Deterministic visual angle derived from session & sequence number so it never encodes secret direction
  const hash = crypto
    .createHash('sha256')
    .update(`${sessionId}:${sequenceNumber}:${guess}`)
    .digest();
  const angleDeg = ((hash[0] << 8) | hash[1]) % 360;

  return { result, proximity, trend, radarRing, angleDeg };
}

export function calculateScore(params: {
  difficulty: Difficulty;
  attemptsUsed: number;
  elapsedTimeMs: number;
  hintsUsed: number;
}): {
  score: number;
  performanceRating: string;
  celebrationLevel: string;
} {
  const cfg = DIFFICULTY_CONFIGS[params.difficulty];
  const rangeSpan = cfg.max - cfg.min + 1;
  const optimalGuesses = Math.max(1, Math.ceil(Math.log2(rangeSpan)));

  // Efficiency factor: 1st try gets maximum multiplier, decays gracefully
  let efficiencyMultiplier = 1.0;
  if (params.attemptsUsed === 1) {
    efficiencyMultiplier = 2.0;
  } else if (params.attemptsUsed <= optimalGuesses) {
    const ratio = (optimalGuesses - params.attemptsUsed) / Math.max(1, optimalGuesses - 1);
    efficiencyMultiplier = 1.15 + ratio * 0.55;
  } else {
    const extra = params.attemptsUsed - optimalGuesses;
    efficiencyMultiplier = Math.max(0.3, 1.1 - extra * 0.08);
  }

  // Speed factor (rewards faster completion, meaningful in all modes and stronger in Medium/Hard/Extreme)
  const seconds = Math.max(1, params.elapsedTimeMs / 1000);
  const targetFastSeconds =
    params.difficulty === 'easy'
      ? 15
      : params.difficulty === 'medium'
        ? 30
        : params.difficulty === 'hard'
          ? 60
          : 75;
  const speedRatio = Math.max(0, Math.min(1, 1 - (seconds - 5) / (targetFastSeconds * 2.5)));
  const maxSpeedBonus = Math.round(cfg.baseScore * (params.difficulty === 'easy' ? 0.25 : 0.45));
  const speedBonus = Math.round(speedRatio * maxSpeedBonus);

  // Hint penalty: -12% per hint used (floor 45%)
  const hintMultiplier = Math.max(0.45, 1 - params.hintsUsed * 0.12);

  const rawScore = (cfg.baseScore * efficiencyMultiplier + speedBonus) * hintMultiplier;
  const score = Math.max(100, Math.round(rawScore / 5) * 5);

  let celebrationLevel = 'Lucky Explorer';
  let performanceRating = 'C+';

  if (params.attemptsUsed === 1) {
    celebrationLevel = 'Perfect Guess';
    performanceRating = 'S+';
  } else if (params.attemptsUsed <= Math.max(2, Math.floor(optimalGuesses * 0.65)) && params.hintsUsed === 0) {
    celebrationLevel = 'Gold Master';
    performanceRating = 'S';
  } else if (params.attemptsUsed <= optimalGuesses + 1) {
    celebrationLevel = 'Clever Hunter';
    performanceRating = 'A';
  } else if (params.attemptsUsed <= optimalGuesses + 4) {
    celebrationLevel = 'Lucky Explorer';
    performanceRating = 'B';
  }

  return { score, performanceRating, celebrationLevel };
}

function isPrime(n: number): boolean {
  if (n < 2) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  for (let i = 3; i * i <= n; i += 2) {
    if (n % i === 0) return false;
  }
  return true;
}

export function generateSmartHint(params: {
  secretNumber: number;
  difficulty: Difficulty;
  min: number;
  max: number;
  guesses: Array<{ guessValue: number; result: GuessResult }>;
  existingHints: HintRecord[];
}): { type: string; message: string } | null {
  const { secretNumber, difficulty, min, max, guesses, existingHints } = params;

  // Derive known narrowed bounds from actual previous guesses
  let knownLow = min;
  let knownHigh = max;
  for (const g of guesses) {
    if (g.result === 'too_low' && g.guessValue + 1 > knownLow) {
      knownLow = g.guessValue + 1;
    } else if (g.result === 'too_high' && g.guessValue - 1 < knownHigh) {
      knownHigh = g.guessValue - 1;
    }
  }

  const usedTypes = new Set(existingHints.map((h) => h.type));
  const candidateSpan = knownHigh - knownLow + 1;

  // Build non-contradictory, strictly non-revealing candidate hints
  const candidates: Array<{ type: string; message: string }> = [];

  // 1. Threshold / Half-range narrowing clue (only if candidateSpan >= 5 so it never singles out the secret)
  if (!usedTypes.has('threshold') && candidateSpan >= 5) {
    const mid = Math.floor((knownLow + knownHigh) / 2);
    if (secretNumber > mid && knownHigh - mid >= 2) {
      candidates.push({
        type: 'threshold',
        message: `Signal scan: the secret number lies above ${mid}.`,
      });
    } else if (secretNumber < mid && mid - knownLow >= 2) {
      candidates.push({
        type: 'threshold',
        message: `Signal scan: the secret number lies below ${mid}.`,
      });
    } else if (secretNumber >= mid && knownHigh - mid >= 2) {
      const shifted = Math.max(knownLow + 1, mid - 1);
      if (secretNumber > shifted) {
        candidates.push({
          type: 'threshold',
          message: `Signal scan: the secret number is strictly greater than ${shifted}.`,
        });
      }
    }
  }

  // 2. Parity clue (even/odd) - verify at least 2 matching numbers exist in [knownLow, knownHigh]
  if (!usedTypes.has('parity') && candidateSpan >= 4) {
    const parity = secretNumber % 2 === 0 ? 'even' : 'odd';
    candidates.push({
      type: 'parity',
      message: `Vault resonance: the target is an ${parity} number.`,
    });
  }

  // 3. Sector / bracket narrowing clue (for non-extreme or medium/hard ranges)
  if (!usedTypes.has('sector') && candidateSpan >= 8) {
    const sectorSize = Math.max(4, Math.ceil(candidateSpan * 0.45));
    const offset = Math.floor(sectorSize / 2);
    const lowBound = Math.max(knownLow, secretNumber - offset);
    const highBound = Math.min(knownHigh, lowBound + sectorSize);
    if (highBound - lowBound >= 3 && highBound - lowBound < candidateSpan) {
      candidates.push({
        type: 'sector',
        message: `Radar triangulation narrows the zone between ${lowBound} and ${highBound}.`,
      });
    }
  }

  // 4. Mathematical divisibility / property clue (tailored for Hard/Extreme or backup)
  if (!usedTypes.has('math') && candidateSpan >= 5) {
    if (difficulty === 'extreme') {
      const digitSum = String(secretNumber)
        .split('')
        .reduce((acc, d) => acc + Number(d), 0);
      candidates.push({
        type: 'math',
        message: `Cryptic cipher: the sum of the target's digits is ${digitSum}.`,
      });
    } else {
      const div5 = secretNumber % 5 === 0;
      const div3 = secretNumber % 3 === 0;
      if (div5) {
        candidates.push({
          type: 'math',
          message: 'Vault property: the secret number is a multiple of 5.',
        });
      } else if (div3) {
        candidates.push({
          type: 'math',
          message: 'Vault property: the secret number is divisible by 3.',
        });
      } else if (isPrime(secretNumber)) {
        candidates.push({
          type: 'math',
          message: 'Vault property: the secret number is a prime number.',
        });
      } else {
        candidates.push({
          type: 'math',
          message: 'Vault property: the secret number is not divisible by 3 or 5.',
        });
      }
    }
  }

  // 5. Fallback proximity band clue if others were exhausted and span still wide
  if (candidates.length === 0 && !usedTypes.has('tens_band') && candidateSpan >= 6) {
    const quarter = Math.max(2, Math.floor(candidateSpan / 3));
    const lowBand = Math.max(knownLow, secretNumber - Math.floor(quarter / 2));
    const highBand = Math.min(knownHigh, lowBand + quarter);
    if (highBand - lowBand >= 2) {
      candidates.push({
        type: 'tens_band',
        message: `Deep scan: focus your search inside ${lowBand}–${highBand}.`,
      });
    }
  }

  if (candidates.length === 0) {
    return null;
  }

  // Prioritize threshold/sector on Easy/Medium, math/threshold on Hard/Extreme
  if (difficulty === 'extreme' || difficulty === 'hard') {
    const ordered = ['threshold', 'math', 'parity', 'sector', 'tens_band'];
    candidates.sort((a, b) => ordered.indexOf(a.type) - ordered.indexOf(b.type));
  }

  return candidates[0];
}

export function evaluateUnlockedAchievements(params: {
  difficulty: Difficulty;
  attemptsUsed: number;
  elapsedTimeMs: number;
  hintsUsed: number;
  score: number;
  alreadyUnlockedKeys: Set<string>;
}): string[] {
  const newlyUnlocked: string[] = [];
  const check = (key: string, condition: boolean) => {
    if (condition && !params.alreadyUnlockedKeys.has(key)) {
      newlyUnlocked.push(key);
    }
  };

  check('first_victory', true);
  check('lucky_explorer', params.difficulty === 'easy' || params.difficulty === 'medium');
  check(
    'sharp_mind',
    (params.difficulty === 'medium' || params.difficulty === 'hard' || params.difficulty === 'extreme') &&
      params.attemptsUsed <= 5
  );
  check('gold_master', params.score >= 3000);
  check(
    'speed_hunter',
    (params.difficulty === 'medium' || params.difficulty === 'hard' || params.difficulty === 'extreme') &&
      params.elapsedTimeMs < 30_000
  );
  check('perfect_guess', params.attemptsUsed === 1);
  check('hard_mode_winner', params.difficulty === 'hard');
  check('extreme_challenger', params.difficulty === 'extreme');
  check('hintless_victory', params.hintsUsed === 0);

  return newlyUnlocked;
}
