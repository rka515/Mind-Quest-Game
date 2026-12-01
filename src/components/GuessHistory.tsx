import React from 'react';
import { ArrowDown, ArrowUp, Check } from 'lucide-react';
import type { GuessRecord } from '../types/game';

interface GuessHistoryProps {
  guesses: GuessRecord[];
}

export const GuessHistory: React.FC<GuessHistoryProps> = ({ guesses }) => {
  const ordered = [...guesses].reverse();

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold text-[var(--accent-gold)]">
          Guess History
        </h2>
        <span className="font-mono-num text-xs text-[var(--text-muted)]">
          {guesses.length} {guesses.length === 1 ? 'guess' : 'guesses'}
        </span>
      </div>

      {ordered.length === 0 ? (
        <p className="py-3 text-xs text-[var(--text-muted)]">
          Your guesses and clues will appear here.
        </p>
      ) : (
        <ul className="mt-2 max-h-44 lg:max-h-64 divide-y divide-white/8 overflow-y-auto pr-1">
          {ordered.map((g) => {
            const isLow = g.result === 'too_low';
            const isHigh = g.result === 'too_high';
            const isCorrect = g.result === 'correct';
            const proxColor =
              g.proximity === 'jackpot'
                ? 'text-[#FFB347]'
                : g.proximity === 'hot'
                  ? 'text-[#FF8C00]'
                  : g.proximity === 'warm'
                    ? 'text-[#D4AF37]'
                    : 'text-[#9CA3AF]';

            return (
              <li
                key={g.id}
                className="flex items-center justify-between gap-2 py-2 text-xs sm:text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-num w-6 text-[11px] text-[var(--text-muted)]">
                    #{g.sequenceNumber}
                  </span>
                  <span className="font-mono-num font-bold text-[var(--text-primary)]">
                    {g.guessValue}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className={`font-mono-num text-[11px] font-semibold uppercase ${proxColor}`}>
                    {g.proximity}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      isCorrect
                        ? 'text-[#FFB347]'
                        : isLow
                          ? 'text-[#D4AF37]'
                          : 'text-[#FF8C00]'
                    }`}
                  >
                    {isLow && <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />}
                    {isHigh && <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />}
                    {isCorrect && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{isCorrect ? 'Correct' : isLow ? 'Too Low' : 'Too High'}</span>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
