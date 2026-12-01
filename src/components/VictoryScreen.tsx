import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Award, BarChart3, Home, RotateCcw } from 'lucide-react';
import type { GameSession } from '../types/game';
import { DIFFICULTIES, formatClock } from '../utils/format';
import { NoxMascot } from './NoxMascot';

interface VictoryScreenProps {
  session: GameSession;
  animationsEnabled: boolean;
  reducedMotion: boolean;
  onPlayAgain: () => void;
  onGoHome: () => void;
  onViewStats: () => void;
}

export const VictoryScreen: React.FC<VictoryScreenProps> = ({
  session,
  animationsEnabled,
  reducedMotion,
  onPlayAgain,
  onGoHome,
  onViewStats,
}) => {
  useEffect(() => {
    if (!animationsEnabled || reducedMotion) return;

    const colors = ['#D4AF37', '#FFB347', '#FF8C00', '#F5F5F5'];
    try {
      void confetti({
        particleCount: 85,
        spread: 75,
        origin: { y: 0.55 },
        colors,
      });
      const timer = window.setTimeout(() => {
        void confetti({
          particleCount: 45,
          angle: 60,
          spread: 55,
          origin: { x: 0.1, y: 0.65 },
          colors,
        });
        void confetti({
          particleCount: 45,
          angle: 120,
          spread: 55,
          origin: { x: 0.9, y: 0.65 },
          colors,
        });
      }, 320);
      return () => window.clearTimeout(timer);
    } catch {
      return undefined;
    }
  }, [animationsEnabled, reducedMotion, session.id]);

  const diffCfg = DIFFICULTIES[session.difficulty];
  const celebration = session.celebrationLevel ?? 'Lucky Explorer';

  return (
    <section className="mx-auto flex w-full max-w-3xl lg:max-w-4xl flex-col items-center gap-6 rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 sm:p-8 text-center shadow-[0_24px_60px_-20px_var(--glow-amber)]">
      <NoxMascot
        mood="victory"
        size="lg"
        animationsEnabled={animationsEnabled}
        reducedMotion={reducedMotion}
        message={`Target ${session.secretNumber} unlocked! That was a ${celebration} run!`}
      />

      <div className="space-y-1.5">
        <p className="text-xs font-semibold tracking-widest text-[var(--accent-warm)] uppercase">
          {celebration} · Grade {session.performanceRating ?? 'A'}
        </p>
        <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[var(--text-primary)]">
          Treasure Discovered
        </h2>
      </div>

      {/* Secret Number Reveal + Key Metrics */}
      <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[#0A0A0A] p-3.5">
          <p className="text-xs text-[var(--text-muted)]">Secret Number</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[var(--accent-warm)]">
            {session.secretNumber}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[#0A0A0A] p-3.5">
          <p className="text-xs text-[var(--text-muted)]">Score</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[var(--text-primary)]">
            {session.score.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[#0A0A0A] p-3.5">
          <p className="text-xs text-[var(--text-muted)]">Attempts</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[var(--text-primary)]">
            {session.attemptsUsed}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[#0A0A0A] p-3.5">
          <p className="text-xs text-[var(--text-muted)]">Time</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[var(--text-primary)]">
            {formatClock(session.elapsedTimeMs)}
          </p>
        </div>
      </div>

      <p className="text-xs text-[var(--text-muted)]">
        {diffCfg.name} Mode ({diffCfg.min}–{diffCfg.max}) · {session.hintsUsed} hint
        {session.hintsUsed === 1 ? '' : 's'} used
      </p>

      {/* Newly Unlocked Achievements */}
      {session.newlyUnlockedAchievements && session.newlyUnlockedAchievements.length > 0 && (
        <div className="w-full rounded-2xl border border-[var(--accent-gold)]/40 bg-[#171308] p-4 text-left">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-warm)]">
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>
              Unlocked {session.newlyUnlockedAchievements.length} Achievement
              {session.newlyUnlockedAchievements.length > 1 ? 's' : ''}
            </span>
          </div>
          <ul className="mt-2 space-y-1.5">
            {session.newlyUnlockedAchievements.map((ach) => (
              <li key={ach.key} className="text-sm text-[var(--text-primary)]">
                <span className="font-semibold text-[var(--accent-gold)]">{ach.title}</span> —{' '}
                <span className="text-[var(--text-muted)]">{ach.description}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Actions */}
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
          <span>Play Again</span>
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
