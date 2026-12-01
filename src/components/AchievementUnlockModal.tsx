import React from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import type { UnlockedAchievement } from '../types/game';
import { renderAchievementIcon } from './AchievementCard';

interface AchievementUnlockModalProps {
  achievements: UnlockedAchievement[];
  onClose: () => void;
}

export const AchievementUnlockModal: React.FC<AchievementUnlockModalProps> = ({
  achievements,
  onClose,
}) => {
  if (achievements.length === 0) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="achievement-unlock-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="relative w-full max-w-md rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-[0_24px_64px_rgba(255,140,0,0.28)]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close achievement notification"
          className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <p className="text-xs font-semibold tracking-widest text-[var(--accent-warm)] uppercase">
          Milestone Reached
        </p>
        <h2
          id="achievement-unlock-title"
          className="font-display mt-1 text-2xl font-bold text-[var(--text-primary)]"
        >
          Achievement{achievements.length > 1 ? 's' : ''} Unlocked
        </h2>

        <ul className="mt-4 space-y-3">
          {achievements.map((ach) => (
            <li
              key={ach.key}
              className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[#0A0A0A] p-3.5"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[#1A1409]">
                {renderAchievementIcon(ach.icon, true)}
              </div>
              <div>
                <p className="font-display text-base font-bold text-[var(--accent-warm)]">
                  {ach.title}
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  {ach.description}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 flex min-h-[46px] w-full items-center justify-center rounded-xl font-display text-sm font-bold text-[#050505]"
          style={{
            background: 'linear-gradient(135deg, var(--accent-warm) 0%, var(--accent-orange) 100%)',
          }}
        >
          Continue
        </button>
      </motion.div>
    </div>
  );
};
