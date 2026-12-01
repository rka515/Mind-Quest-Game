import React from 'react';
import { BarChart3, Home, RotateCcw } from 'lucide-react';
import type { GameSession } from '../types/game';
import { DIFFICULTIES, formatClock } from '../utils/format';
import { NoxMascot } from './NoxMascot';

interface GameOverScreenProps {
  session: GameSession;
  animationsEnabled: boolean;
  reducedMotion: boolean;
  onPlayAgain: () => void;
  onGoHome: () => void;
  onViewStats: () => void;
}

export const GameOverScreen: React.FC<GameOverScreenProps> = ({
  session,
  animationsEnabled,
  reducedMotion,
  onPlayAgain,
  onGoHome,
  onViewStats,
}) => {
  const diffCfg = DIFFICULTIES[session.difficulty];
  const reasonLabel =
    session.lossReason === 'time_expired'
      ? 'The vault clock ran out'
      : session.lossReason === 'abandoned'
        ? 'Expedition ended early'
        : 'All attempts were used';

  return (
    <section className="mx-auto flex w-full max-w-3xl lg:max-w-4xl flex-col items-center gap-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-8 text-center">
      <NoxMascot
        mood="game_over"
        size="lg"
        animationsEnabled={animationsEnabled}
        reducedMotion={reducedMotion}
        message={`So close! The vault held ${session.secretNumber}. Every hunt sharpens your radar—ready for another run?`}
      />

      <div className="space-y-1.5">
        <p className="text-xs font-semibold tracking-widest text-[var(--accent-orange)] uppercase">
          {reasonLabel}
        </p>
        <h2 className="font-display text-3xl font-extrabold text-[var(--text-primary)]">
          Vault Sealed
        </h2>
      </div>

      <div className="grid w-full grid-cols-3 gap-3">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[#0A0A0A] p-3.5">
          <p className="text-xs text-[var(--text-muted)]">Secret Number</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[var(--accent-warm)]">
            {session.secretNumber}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[#0A0A0A] p-3.5">
          <p className="text-xs text-[var(--text-muted)]">Attempts</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[var(--text-primary)]">
            {session.attemptsUsed}
            {session.attemptsLimit ? `/${session.attemptsLimit}` : ''}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[#0A0A0A] p-3.5">
          <p className="text-xs text-[var(--text-muted)]">Time</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[var(--text-primary)]">
            {formatClock(session.elapsedTimeMs)}
          </p>
        </div>
      </div>

      {session.guesses.length > 0 && (
        <div className="w-full rounded-2xl border border-white/10 bg-[#0A0A0A] p-4 text-left">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Your Guesses ({diffCfg.name} · {diffCfg.min}–{diffCfg.max})
          </p>
          <div className="mt-2 flex flex-wrap gap-2 font-mono-num text-sm">
            {session.guesses.map((g) => (
              <span
                key={g.id}
                className="rounded-lg border border-white/10 bg-[#171717] px-2.5 py-1 text-[var(--text-primary)]"
              >
                {g.guessValue} ({g.result === 'too_low' ? '↑' : '↓'})
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex w-full flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={onPlayAgain}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-5 font-display text-sm font-bold text-[#050505] transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[var(--accent-warm)]"
          style={{
            background: 'linear-gradient(135deg, var(--accent-warm) 0%, var(--accent-orange) 100%)',
          }}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Retry</span>
        </button>

        <button
          type="button"
          onClick={onViewStats}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[#0A0A0A] px-5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[#1A1712] focus-visible:outline-2 focus-visible:outline-[var(--accent-warm)]"
        >
          <BarChart3 className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
          <span>Statistics</span>
        </button>

        <button
          type="button"
          onClick={onGoHome}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0A0A0A] px-5 text-sm font-semibold text-[var(--text-muted)] hover:text-white focus-visible:outline-2 focus-visible:outline-[var(--accent-warm)]"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          <span>Home</span>
        </button>
      </div>
    </section>
  );
};
