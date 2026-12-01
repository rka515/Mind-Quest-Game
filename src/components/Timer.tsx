import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { formatClock } from '../utils/format';

interface TimerProps {
  startedAt: number;
  elapsedTimeMs: number;
  timeLimitMs: number | null;
  isActive: boolean;
  onTimeExpired?: () => void;
}

export const Timer: React.FC<TimerProps> = ({
  startedAt,
  elapsedTimeMs,
  timeLimitMs,
  isActive,
  onTimeExpired,
}) => {
  const [displayMs, setDisplayMs] = useState<number>(() => {
    if (!isActive) return elapsedTimeMs;
    return Math.max(0, Date.now() - startedAt);
  });

  useEffect(() => {
    if (!isActive) {
      setDisplayMs(elapsedTimeMs);
      return;
    }

    let expiredNotified = false;
    const syncClock = () => {
      const elapsed = Math.max(0, Date.now() - startedAt);
      setDisplayMs(elapsed);
      if (timeLimitMs !== null && elapsed >= timeLimitMs && !expiredNotified) {
        expiredNotified = true;
        onTimeExpired?.();
      }
    };

    syncClock();
    const interval = window.setInterval(syncClock, 500);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [startedAt, elapsedTimeMs, timeLimitMs, isActive, onTimeExpired]);

  const isCountdown = timeLimitMs !== null;
  const shownMs = isCountdown ? Math.max(0, timeLimitMs - displayMs) : displayMs;
  const isUrgent = isCountdown && isActive && shownMs <= 25_000;

  return (
    <div className="flex items-center gap-2">
      <Clock
        className={`h-4 w-4 ${isUrgent ? 'text-[#FF8C00]' : 'text-[var(--accent-gold)]'}`}
        aria-hidden="true"
      />
      <div className="flex flex-col">
        <span className="text-[11px] leading-none text-[var(--text-muted)]">
          {isCountdown ? 'Time Left' : 'Elapsed'}
        </span>
        <span
          className={`font-mono-num text-base font-bold leading-tight ${
            isUrgent ? 'text-[#FF8C00]' : 'text-[var(--text-primary)]'
          }`}
        >
          {formatClock(shownMs)}
        </span>
      </div>
    </div>
  );
};
