import React from 'react';
import type { Difficulty } from '../types/game';
import { DIFFICULTIES, formatClock } from '../utils/format';

interface DifficultySelectorProps {
  selected: Difficulty;
  onSelect: (difficulty: Difficulty) => void;
  disabled?: boolean;
}

export const DifficultySelector: React.FC<DifficultySelectorProps> = ({
  selected,
  onSelect,
  disabled = false,
}) => {
  const levels = Object.values(DIFFICULTIES);

  return (
    <div
      role="group"
      aria-label="Select difficulty"
      className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[#0B0B0B] p-1.5"
    >
      {levels.map((cfg) => {
        const isSelected = selected === cfg.id;
        return (
          <button
            key={cfg.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(cfg.id)}
            aria-pressed={isSelected}
            className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl px-1.5 py-1.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-warm)] disabled:cursor-not-allowed disabled:opacity-50 ${
              isSelected
                ? 'bg-[var(--bg-surface-elevated)] border border-[var(--accent-warm)]/60 text-[var(--accent-warm)]'
                : 'border border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="font-display text-xs sm:text-sm font-bold leading-tight">
              {cfg.name}
            </span>
            <span className="font-mono-num text-[10px] sm:text-[11px] opacity-80 leading-tight mt-0.5">
              {cfg.min}–{cfg.max}
              {cfg.timeLimitMs ? ` · ${formatClock(cfg.timeLimitMs)}` : ''}
            </span>
          </button>
        );
      })}
    </div>
  );
};
