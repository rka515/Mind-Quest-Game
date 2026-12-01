import React from 'react';
import {
  Compass,
  Crown,
  Eye,
  Flame,
  Lock,
  Shield,
  Sparkles,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import type { AchievementItem } from '../types/game';
import { formatDateShort } from '../utils/format';

interface AchievementCardProps {
  achievement: AchievementItem;
}

export function renderAchievementIcon(icon: string, unlocked: boolean) {
  const cls = `h-5 w-5 ${unlocked ? 'text-[var(--accent-warm)]' : 'text-white/30'}`;
  switch (icon) {
    case 'trophy':
      return <Trophy className={cls} aria-hidden="true" />;
    case 'compass':
      return <Compass className={cls} aria-hidden="true" />;
    case 'zap':
      return <Zap className={cls} aria-hidden="true" />;
    case 'crown':
      return <Crown className={cls} aria-hidden="true" />;
    case 'timer':
      return <Timer className={cls} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'shield':
      return <Shield className={cls} aria-hidden="true" />;
    case 'flame':
      return <Flame className={cls} aria-hidden="true" />;
    case 'eye':
      return <Eye className={cls} aria-hidden="true" />;
    default:
      return <Trophy className={cls} aria-hidden="true" />;
  }
}

export const AchievementCard: React.FC<AchievementCardProps> = ({ achievement }) => {
  return (
    <article
      className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-colors ${
        achievement.unlocked
          ? 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]'
          : 'border-white/10 bg-[var(--bg-surface)] opacity-75'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              achievement.unlocked
                ? 'border-[var(--border-strong)] bg-[#1A1409]'
                : 'border-white/10 bg-[#0A0A0A]'
            }`}
          >
            {renderAchievementIcon(achievement.icon, achievement.unlocked)}
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
              {achievement.title}
            </h3>
            <p className="text-xs text-[var(--text-muted)]">{achievement.unlockCondition}</p>
          </div>
        </div>

        {achievement.unlocked ? (
          <span className="text-xs font-semibold text-[var(--accent-warm)]">Unlocked</span>
        ) : (
          <Lock className="h-4 w-4 shrink-0 text-white/30" aria-label="Locked" />
        )}
      </div>

      <p className="text-sm leading-relaxed text-[var(--text-muted)]">{achievement.description}</p>

      <div className="border-t border-white/10 pt-2 text-xs text-[var(--text-muted)]">
        {achievement.unlocked
          ? `Earned ${formatDateShort(achievement.unlockedAt)}`
          : 'Locked · Complete condition to earn'}
      </div>
    </article>
  );
};
