import React from 'react';
import type { ThemeId } from '../types/game';

interface ThemeSelectorProps {
  currentTheme: ThemeId;
  onSelect: (theme: ThemeId) => void;
}

const THEMES: Array<{
  id: ThemeId;
  name: string;
  description: string;
  swatches: [string, string, string];
}> = [
  {
    id: 'golden-night',
    name: 'Golden Night',
    description: 'Signature jet black, metallic gold, and amber orange.',
    swatches: ['#050505', '#D4AF37', '#FF8C00'],
  },
  {
    id: 'ember',
    name: 'Ember',
    description: 'Warm obsidian canvas with molten copper and blaze orange.',
    swatches: ['#070404', '#E5A93C', '#FF5E1A'],
  },
  {
    id: 'midnight-gold',
    name: 'Midnight Gold',
    description: 'Deep nocturnal navy-black with champagne gold and solar amber.',
    swatches: ['#04070E', '#E6C25A', '#F59E0B'],
  },
];

export const ThemeSelector: React.FC<ThemeSelectorProps> = ({ currentTheme, onSelect }) => {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {THEMES.map((t) => {
        const active = currentTheme === t.id;
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(t.id)}
            className={`flex flex-col gap-2.5 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-warm)] ${
              active
                ? 'border-[var(--accent-warm)] bg-[var(--bg-surface-elevated)]'
                : 'border-[var(--border-subtle)] bg-[#0B0B0B] hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                {t.name}
              </span>
              <div className="flex items-center gap-1" aria-hidden="true">
                {t.swatches.map((hex) => (
                  <span
                    key={hex}
                    className="h-3.5 w-3.5 rounded-full border border-white/20"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">{t.description}</p>
          </button>
        );
      })}
    </div>
  );
};
