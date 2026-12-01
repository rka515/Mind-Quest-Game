import React from 'react';
import { AchievementCard } from '../components/AchievementCard';
import type { AchievementItem } from '../types/game';

interface AchievementsScreenProps {
  achievements: AchievementItem[];
  loading: boolean;
}

export const AchievementsScreen: React.FC<AchievementsScreenProps> = ({
  achievements,
  loading,
}) => {
  if (loading && achievements.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-[var(--text-muted)]">
        Loading treasure vault achievements…
      </div>
    );
  }

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const totalCount = achievements.length;
  const pct = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-widest text-[var(--accent-gold)] uppercase">
            Trophy Vault
          </p>
          <h1 className="font-display text-3xl font-extrabold text-[var(--text-primary)]">
            Achievements
          </h1>
        </div>
        <div className="text-right">
          <p className="font-mono-num text-lg font-bold text-[var(--accent-warm)]">
            {unlockedCount} / {totalCount} Unlocked
          </p>
          <p className="text-xs text-[var(--text-muted)]">{pct}% complete</p>
        </div>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/10 bg-[#0A0A0A]">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${pct}%`,
            background: 'linear-gradient(90deg, var(--accent-gold), var(--accent-orange))',
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {achievements.map((ach) => (
          <AchievementCard key={ach.key} achievement={ach} />
        ))}
      </div>
    </div>
  );
};
