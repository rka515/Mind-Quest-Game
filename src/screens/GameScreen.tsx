import React, { useMemo, useState } from 'react';
import { Flag, Lightbulb, RotateCcw } from 'lucide-react';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { DifficultySelector } from '../components/DifficultySelector';
import { GameOverScreen } from '../components/GameOverScreen';
import { GuessHistory } from '../components/GuessHistory';
import { NoxMascot, type NoxMood } from '../components/NoxMascot';
import { NumberInput } from '../components/NumberInput';
import { Radar } from '../components/Radar';
import { Timer } from '../components/Timer';
import { VictoryScreen } from '../components/VictoryScreen';
import type { Difficulty, GameSession } from '../types/game';
import { DIFFICULTIES } from '../utils/format';

interface GameScreenProps {
  session: GameSession | null;
  selectedDifficulty: Difficulty;
  animationsEnabled: boolean;
  reducedMotion: boolean;
  isStarting: boolean;
  isSubmittingGuess: boolean;
  isRequestingHint: boolean;
  apiError: string | null;
  onClearApiError: () => void;
  onChangeDifficulty: (diff: Difficulty) => Promise<void>;
  onSubmitGuess: (value: number) => Promise<void>;
  onRequestHint: () => Promise<void>;
  onTimeExpired: () => Promise<void>;
  onRestartGame: () => Promise<void>;
  onAbandonGame: () => Promise<void>;
  onViewStats: () => void;
}

export const GameScreen: React.FC<GameScreenProps> = ({
  session,
  selectedDifficulty,
  animationsEnabled,
  reducedMotion,
  isStarting,
  isSubmittingGuess,
  isRequestingHint,
  apiError,
  onClearApiError,
  onChangeDifficulty,
  onSubmitGuess,
  onRequestHint,
  onTimeExpired,
  onRestartGame,
  onAbandonGame,
  onViewStats,
}) => {
  const [pendingDifficulty, setPendingDifficulty] = useState<Difficulty | null>(null);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);

  const activeDiff = session?.difficulty ?? selectedDifficulty;
  const diffCfg = DIFFICULTIES[activeDiff];
  const latestGuess =
    session && session.guesses.length > 0
      ? session.guesses[session.guesses.length - 1]
      : null;

  const { noxMood, noxMessage, feedbackHeadline } = useMemo<{
    noxMood: NoxMood;
    noxMessage: string;
    feedbackHeadline: string;
  }>(() => {
    if (!session) {
      return {
        noxMood: 'welcome',
        noxMessage: `Opening the ${diffCfg.name} vault (${diffCfg.min}–${diffCfg.max})…`,
        feedbackHeadline: 'Preparing Hunt',
      };
    }

    if (!latestGuess) {
      return {
        noxMood: 'welcome',
        noxMessage: `I locked a secret number from ${session.numberRangeMin} to ${session.numberRangeMax}. Take your first guess!`,
        feedbackHeadline: 'Ready to Hunt',
      };
    }

    if (latestGuess.result === 'correct') {
      return {
        noxMood: 'victory',
        noxMessage: `Direct hit! ${latestGuess.guessValue} is the secret number!`,
        feedbackHeadline: 'CORRECT — Secret Number Discovered!',
      };
    }

    const dirLabel =
      latestGuess.result === 'too_low'
        ? `TOO LOW — ${latestGuess.guessValue} is below target (Go Higher)`
        : `TOO HIGH — ${latestGuess.guessValue} is above target (Go Lower)`;

    if (latestGuess.proximity === 'hot') {
      return {
        noxMood: 'very_close',
        noxMessage: `HOT! ${latestGuess.guessValue} is very close—go ${
          latestGuess.result === 'too_low' ? 'higher' : 'lower'
        }!`,
        feedbackHeadline: `HOT · ${dirLabel}`,
      };
    }

    if (latestGuess.trend === 'closer' || latestGuess.proximity === 'warm') {
      return {
        noxMood: 'getting_closer',
        noxMessage: `WARM! ${latestGuess.guessValue} is getting closer—aim ${
          latestGuess.result === 'too_low' ? 'higher' : 'lower'
        }.`,
        feedbackHeadline: `WARM · ${dirLabel}`,
      };
    }

    return {
      noxMood: latestGuess.result === 'too_low' ? 'too_low' : 'too_high',
      noxMessage:
        latestGuess.result === 'too_low'
          ? `${latestGuess.guessValue} is too low. Aim higher!`
          : `${latestGuess.guessValue} is too high. Aim lower!`,
      feedbackHeadline: dirLabel,
    };
  }, [session, latestGuess, diffCfg.name, diffCfg.min, diffCfg.max]);

  if (session?.status === 'won') {
    return (
      <VictoryScreen
        session={session}
        animationsEnabled={animationsEnabled}
        reducedMotion={reducedMotion}
        onPlayAgain={() => void onRestartGame()}
        onGoHome={() => void onRestartGame()}
        onViewStats={onViewStats}
      />
    );
  }

  if (session && (session.status === 'lost' || session.status === 'abandoned')) {
    return (
      <GameOverScreen
        session={session}
        animationsEnabled={animationsEnabled}
        reducedMotion={reducedMotion}
        onPlayAgain={() => void onRestartGame()}
        onGoHome={() => void onRestartGame()}
        onViewStats={onViewStats}
      />
    );
  }

  const handleDifficultyTap = (diff: Difficulty) => {
    if (diff === activeDiff && session?.status === 'active') return;
    if (session && session.status === 'active' && session.attemptsUsed > 0) {
      setPendingDifficulty(diff);
      return;
    }
    void onChangeDifficulty(diff);
  };

  const handleRestartTap = () => {
    if (session && session.status === 'active' && session.attemptsUsed > 0) {
      setConfirmRestart(true);
      return;
    }
    void onRestartGame();
  };

  const min = session?.numberRangeMin ?? diffCfg.min;
  const max = session?.numberRangeMax ?? diffCfg.max;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 lg:space-y-5">
      {/* Compact Game Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            MindQuest <span className="text-[var(--accent-warm)]">— The Secret Hunt</span>
          </h1>
          <p className="text-xs text-[var(--text-muted)]">Think. Guess. Discover.</p>
        </div>

        <div className="flex items-center gap-2">
          {session?.status === 'active' && session.attemptsUsed > 0 && (
            <button
              type="button"
              disabled={isStarting}
              onClick={() => setConfirmAbandon(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:border-white/25 hover:text-[var(--text-primary)] disabled:opacity-50"
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Give Up</span>
            </button>
          )}
          <button
            type="button"
            disabled={isStarting}
            onClick={handleRestartTap}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
            <span>New Game</span>
          </button>
        </div>
      </div>

      {/* Compact Difficulty Selector */}
      <DifficultySelector
        selected={activeDiff}
        onSelect={handleDifficultyTap}
        disabled={isStarting}
      />

      {/* Responsive Main Layout: stacked on mobile/tablet, side-by-side on laptop/desktop */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-6">
        {/* Primary Unified Game Card */}
        <section className="min-w-0 lg:col-span-7 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5">
        {/* Compact Status Strip: Range · Attempts · Timer · Hint */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">Range</span>
              <span className="font-mono-num text-base font-bold text-[var(--accent-warm)]">
                {min} – {max}
              </span>
            </div>

            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">
                {session?.attemptsLimit ? 'Attempts Left' : 'Attempts'}
              </span>
              <span className="font-mono-num text-base font-bold text-[var(--text-primary)]">
                {session
                  ? session.attemptsLimit !== null
                    ? `${session.attemptsRemaining} / ${session.attemptsLimit}`
                    : session.attemptsUsed
                  : 0}
              </span>
            </div>

            {session && (
              <Timer
                startedAt={session.startedAt}
                elapsedTimeMs={session.elapsedTimeMs}
                timeLimitMs={session.timeLimitMs}
                isActive={session.status === 'active'}
                onTimeExpired={() => void onTimeExpired()}
              />
            )}
          </div>

          <button
            type="button"
            disabled={!session || isRequestingHint || (session?.hintsRemaining ?? 0) <= 0}
            onClick={() => void onRequestHint()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[#191308] px-3 text-xs font-semibold text-[var(--accent-warm)] hover:bg-[#261D0D] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isRequestingHint
                ? 'Scanning…'
                : `Hint (${session?.hintsRemaining ?? diffCfg.hintsLimit})`}
            </span>
          </button>
        </div>

        {/* Nox Mascot + Live Feedback */}
        <div key={latestGuess?.id ?? 'ready'} className="space-y-2">
          <p
            aria-live="polite"
            className="font-mono-num text-xs font-bold tracking-wide text-[var(--accent-warm)] uppercase"
          >
            {feedbackHeadline}
          </p>
          <NoxMascot
            mood={noxMood}
            size="sm"
            layout="inline"
            animationsEnabled={animationsEnabled}
            reducedMotion={reducedMotion}
            message={noxMessage}
          />
        </div>

        {/* Number Input & Guess Button */}
        <NumberInput
          min={min}
          max={max}
          disabled={!session || session.status !== 'active' || isStarting}
          isSubmitting={isSubmittingGuess}
          existingGuesses={session ? session.guesses.map((g) => g.guessValue) : []}
          externalError={apiError}
          onClearExternalError={onClearApiError}
          onSubmitGuess={onSubmitGuess}
        />

        {/* Inline Revealed Hints (only when used) */}
        {session && session.hints.length > 0 && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[#0A0A0A] px-3.5 py-2.5 space-y-1">
            {session.hints.map((h) => (
              <p key={h.index} className="text-xs text-[var(--text-primary)]">
                <span className="font-mono-num font-bold text-[var(--accent-orange)] mr-1.5">
                  Hint {h.index}:
                </span>
                <span>{h.message}</span>
              </p>
            ))}
          </div>
        )}
        </section>

        {/* Compact Hunt Radar & Guess History */}
        <div className="min-w-0 lg:col-span-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Radar
            guesses={session?.guesses ?? []}
            min={min}
            max={max}
            animationsEnabled={animationsEnabled}
            reducedMotion={reducedMotion}
          />
          <GuessHistory guesses={session?.guesses ?? []} />
        </div>
      </div>

      {/* Confirmation for Switching Difficulty Mid-Round */}
      <ConfirmationDialog
        open={pendingDifficulty !== null}
        title={`Switch to ${pendingDifficulty ? DIFFICULTIES[pendingDifficulty].name : ''} Mode?`}
        description="Starting a new difficulty will end your current round in progress."
        confirmLabel="Switch & Start"
        isBusy={isStarting}
        onCancel={() => setPendingDifficulty(null)}
        onConfirm={() => {
          const target = pendingDifficulty;
          setPendingDifficulty(null);
          if (target) void onChangeDifficulty(target);
        }}
      />

      {/* Confirmation for Restarting Mid-Round */}
      <ConfirmationDialog
        open={confirmRestart}
        title="Start a Fresh Round?"
        description="Your current guesses will be cleared and a new secret number will be generated."
        confirmLabel="New Round"
        isBusy={isStarting}
        onCancel={() => setConfirmRestart(false)}
        onConfirm={() => {
          setConfirmRestart(false);
          void onRestartGame();
        }}
      />

      {/* Confirmation for Giving Up Mid-Round */}
      <ConfirmationDialog
        open={confirmAbandon}
        title="Reveal the Secret Number?"
        description="Ending this round early will reveal the secret number and record the hunt as abandoned."
        confirmLabel="Give Up & Reveal"
        isBusy={isStarting}
        onCancel={() => setConfirmAbandon(false)}
        onConfirm={() => {
          setConfirmAbandon(false);
          void onAbandonGame();
        }}
      />
    </div>
  );
};
