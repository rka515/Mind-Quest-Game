import React from 'react';
import type { GuessRecord, ProximityCategory } from '../types/game';

interface RadarProps {
  guesses: GuessRecord[];
  min: number;
  max: number;
  animationsEnabled: boolean;
  reducedMotion: boolean;
}

const PROXIMITY_META: Record<
  ProximityCategory,
  { label: string; color: string; description: string }
> = {
  cold: { label: 'COLD', color: '#9CA3AF', description: 'Far from target' },
  warm: { label: 'WARM', color: '#D4AF37', description: 'Getting closer' },
  hot: { label: 'HOT', color: '#FF8C00', description: 'Very close!' },
  jackpot: { label: 'JACKPOT', color: '#FFB347', description: 'Exact match!' },
};

export const Radar: React.FC<RadarProps> = ({
  guesses,
  min,
  max,
  animationsEnabled,
  reducedMotion,
}) => {
  const latest = guesses.length > 0 ? guesses[guesses.length - 1] : null;
  const meta = latest ? PROXIMITY_META[latest.proximity] : null;
  const shouldSpin = animationsEnabled && !reducedMotion;

  let narrowedMin = min;
  let narrowedMax = max;
  for (const g of guesses) {
    if (g.result === 'too_low' && g.guessValue + 1 > narrowedMin) {
      narrowedMin = g.guessValue + 1;
    } else if (g.result === 'too_high' && g.guessValue - 1 < narrowedMax) {
      narrowedMax = g.guessValue - 1;
    } else if (g.result === 'correct') {
      narrowedMin = g.guessValue;
      narrowedMax = g.guessValue;
    }
  }

  const totalSpan = Math.max(1, max - min);
  const leftPct = ((narrowedMin - min) / totalSpan) * 100;
  const widthPct = Math.max(3, ((narrowedMax - narrowedMin) / totalSpan) * 100);
  const recentBlips = guesses.slice(-6);

  return (
    <div className="flex items-center gap-3 sm:gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
      {/* Compact Circular Radar */}
      <div className="relative h-20 w-20 sm:h-24 sm:w-24 shrink-0">
        <div className="relative h-full w-full overflow-hidden rounded-full border border-[var(--border-strong)] bg-[#070707]">
          <div className="absolute inset-y-0 left-1/2 w-px bg-[#D4AF37]/15" />
          <div className="absolute inset-x-0 top-1/2 h-px bg-[#D4AF37]/15" />
          <div className="absolute inset-[16%] rounded-full border border-[#D4AF37]/20" />
          <div className="absolute inset-[36%] rounded-full border border-[#FF8C00]/35" />

          <div
            aria-hidden="true"
            className={`absolute inset-0 rounded-full ${shouldSpin ? 'animate-radar-sweep' : ''}`}
            style={{
              background:
                'conic-gradient(from 0deg, rgba(255, 179, 71, 0.25) 0deg, rgba(212, 175, 55, 0.05) 45deg, transparent 75deg, transparent 360deg)',
            }}
          />

          <div className="absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#D4AF37]" />

          {recentBlips.map((g, index) => {
            const isLatest = index === recentBlips.length - 1;
            const radiusPct = g.radarRing === 0 ? 0 : g.radarRing === 1 ? 18 : g.radarRing === 2 ? 31 : 42;
            const rad = (g.angleDeg * Math.PI) / 180;
            const x = 50 + radiusPct * Math.cos(rad);
            const y = 50 + radiusPct * Math.sin(rad);
            const dotColor = PROXIMITY_META[g.proximity].color;

            return (
              <div
                key={g.id}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${x}%`, top: `${y}%` }}
              >
                <span
                  className="block rounded-full"
                  style={{
                    width: isLatest ? '8px' : '5px',
                    height: isLatest ? '8px' : '5px',
                    backgroundColor: dotColor,
                    opacity: isLatest ? 1 : 0.5,
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Proximity Status & Active Range Bar */}
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <span className="text-xs font-semibold text-[var(--accent-gold)]">Hunt Radar</span>
          <span
            className="font-mono-num text-xs font-bold tracking-wider"
            style={{ color: meta ? meta.color : 'var(--text-muted)' }}
          >
            {meta ? `${meta.label} · ${meta.description}` : 'STANDBY'}
          </span>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>Narrowed Window</span>
            <span className="font-mono-num font-semibold text-[var(--text-primary)]">
              {narrowedMin} – {narrowedMax}
            </span>
          </div>
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#070707] border border-white/10">
            <div
              className="absolute inset-y-0 rounded-full transition-all duration-300"
              style={{
                left: `${leftPct}%`,
                width: `${widthPct}%`,
                background: 'linear-gradient(90deg, var(--accent-gold), var(--accent-orange))',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
