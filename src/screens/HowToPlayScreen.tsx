import React, { useState } from 'react';
import { ArrowLeft, Award, Clock, Compass, Lightbulb, Play, Radar as RadarIcon, Shield, Trophy } from 'lucide-react';
import { NoxMascot } from '../components/NoxMascot';
import { DIFFICULTIES, formatClock } from '../utils/format';

interface HowToPlayScreenProps {
  onStartPlaying: () => void;
  onBack?: () => void;
}

export const HowToPlayScreen: React.FC<HowToPlayScreenProps> = ({ onStartPlaying, onBack }) => {
  const [demoMood, setDemoMood] = useState<'welcome' | 'too_low' | 'too_high' | 'very_close' | 'victory'>('welcome');

  const demoMessages: Record<typeof demoMood, string> = {
    welcome: 'Tap a reaction below to preview how I guide you during a live hunt!',
    too_low: 'Your guess is below the secret number—aim higher!',
    too_high: 'Your guess overshot the vault—aim lower!',
    very_close: 'Scorching hot! You are within 5% of the secret number!',
    victory: 'Jackpot! You found the treasure code!',
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--accent-warm)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Settings</span>
            </button>
          )}
          <p className="text-xs font-semibold tracking-widest text-[var(--accent-gold)] uppercase">
            Expedition Field Guide
          </p>
          <h1 className="font-display text-3xl font-extrabold text-[var(--text-primary)]">
            How to Play MindQuest
          </h1>
        </div>
        <button
          type="button"
          onClick={onStartPlaying}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 font-display text-sm font-bold text-[#050505]"
          style={{
            background: 'linear-gradient(135deg, var(--accent-warm) 0%, var(--accent-orange) 100%)',
          }}
        >
          <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          <span>Play Now</span>
        </button>
      </div>

      {/* Interactive Illustrated Tutorial with Nox */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5">
        <div className="flex flex-col items-center gap-6 md:flex-row">
          <div className="shrink-0">
            <NoxMascot mood={demoMood} size="md" message={demoMessages[demoMood]} />
          </div>

          <div className="flex-1 space-y-3">
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
              01. Meet Nox &amp; The Secret Number
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">
              At the start of every round, the server locks a random whole number inside the vault
              range. Type a guess with your keyboard (press Enter to submit) or tap the arcade
              keypad. After every guess, Nox tells you whether to go{' '}
              <strong className="text-[var(--text-primary)]">Higher</strong> or{' '}
              <strong className="text-[var(--text-primary)]">Lower</strong>.
            </p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'welcome', label: 'Start' },
                  { id: 'too_low', label: 'Too Low' },
                  { id: 'too_high', label: 'Too High' },
                  { id: 'very_close', label: 'Very Close' },
                  { id: 'victory', label: 'Jackpot' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDemoMood(item.id)}
                  className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                    demoMood === item.id
                      ? 'border-[var(--accent-warm)] bg-[var(--bg-surface-elevated)] text-[var(--accent-warm)]'
                      : 'border-white/15 bg-[#0A0A0A] text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Radar & Hints */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <RadarIcon className="h-5 w-5 text-[var(--accent-warm)]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              02. Reading the Hunt Radar
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            Every valid guess places a glowing blip on the circular radar based on how close you
            are to the secret number, without giving away exact distances:
          </p>
          <ul className="space-y-2 text-sm">
            <li>
              <span className="font-mono-num font-bold text-[#9CA3AF]">COLD</span> — Outer ring.
              More than 18% of the vault span away.
            </li>
            <li>
              <span className="font-mono-num font-bold text-[#D4AF37]">WARM</span> — Middle ring.
              Within 18% of the secret target.
            </li>
            <li>
              <span className="font-mono-num font-bold text-[#FF8C00]">HOT</span> — Inner ring.
              Within 5%—you are very close!
            </li>
            <li>
              <span className="font-mono-num font-bold text-[#FFB347]">JACKPOT</span> — Center core.
              Exact match discovered!
            </li>
          </ul>
        </article>

        <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <Lightbulb className="h-5 w-5 text-[var(--accent-gold)]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              03. Smart Hints
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            Need a tactical edge? Request a server-verified hint—such as parity (even/odd), a
            narrowed threshold, or a mathematical property. Hints are completely optional:
          </p>
          <ul className="space-y-2 text-sm text-[var(--text-muted)]">
            <li>· Easy: up to 3 hints · Medium &amp; Hard: up to 4 hints · Extreme: 3 cryptic hints</li>
            <li>· Hints never contradict your past guesses or reveal the exact number.</li>
            <li>· Using a hint reduces your final round score by 12%, while 0-hint wins earn the Hintless Victory trophy.</li>
          </ul>
        </article>
      </section>

      {/* Difficulty Breakdown */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <Shield className="h-5 w-5 text-[var(--accent-orange)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            04. Difficulty Levels, Timer &amp; Attempts
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.values(DIFFICULTIES).map((d) => (
            <div key={d.id} className="rounded-2xl border border-white/10 bg-[#0A0A0A] p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-[var(--accent-warm)]">{d.name}</span>
                <span className="font-mono-num text-xs text-[var(--text-muted)]">
                  Base {d.baseScore.toLocaleString()}
                </span>
              </div>
              <p className="font-mono-num text-xs text-[var(--text-primary)]">
                Range: {d.min}–{d.max}
              </p>
              <p className="font-mono-num text-xs text-[var(--text-muted)]">
                Attempts: {d.attemptsLimit ?? 'Unlimited'}
              </p>
              <p className="font-mono-num text-xs text-[var(--text-muted)]">
                Clock: {d.timeLimitMs ? `${formatClock(d.timeLimitMs)} limit` : 'Elapsed timer'}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Scoring Formula & Achievements */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-[var(--accent-warm)]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              05. Scoring Formula
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            All scores are calculated and validated on the server when you win:
          </p>
          <div className="rounded-xl border border-white/10 bg-[#0A0A0A] p-3.5 font-mono-num text-xs leading-relaxed text-[var(--accent-warm)]">
            Score = ((Base × Efficiency) + Speed Bonus) × Hint Factor
          </div>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
            <li className="flex items-center gap-2">
              <Compass className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
              <span>Efficiency compares your guesses to binary-search optimal steps (2.0× on 1st guess!).</span>
            </li>
            <li className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
              <span>Faster completions earn up to +45% speed bonus on Medium, Hard, and Extreme.</span>
            </li>
          </ul>
        </article>

        <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-[var(--accent-orange)]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              06. Achievements &amp; Fair Play
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            Earn 9 persistent trophies—from <strong className="text-white">First Victory</strong>{' '}
            and <strong className="text-white">Speed Hunter</strong> to{' '}
            <strong className="text-white">Perfect Guess</strong> and{' '}
            <strong className="text-white">Extreme Challenger</strong>. No daily streaks or
            pressure—every hunt stands on your skill and personal bests.
          </p>
        </article>
      </section>
    </div>
  );
};
