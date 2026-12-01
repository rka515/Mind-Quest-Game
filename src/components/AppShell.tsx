import React from 'react';
import { BarChart3, Gamepad2, Settings, Volume2, VolumeX } from 'lucide-react';
import type { PlayerProfile, ScreenId } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  currentScreen: ScreenId;
  soundEnabled: boolean;
  player: PlayerProfile | null;
  isOnline: boolean;
  onNavigate: (screen: 'game' | 'statistics' | 'settings') => void;
  onToggleSound: () => void;
  onOpenAccount: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentScreen,
  soundEnabled,
  player,
  isOnline,
  onNavigate,
  onToggleSound,
  onOpenAccount,
  children,
}) => {
  const navItems: Array<{ id: 'game' | 'statistics' | 'settings'; label: string; icon: React.ReactNode }> = [
    { id: 'game', label: 'Home', icon: <Gamepad2 className="h-5 w-5" aria-hidden="true" /> },
    { id: 'statistics', label: 'Statistics', icon: <BarChart3 className="h-5 w-5" aria-hidden="true" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-5 w-5" aria-hidden="true" /> },
  ];

  const activeNav: 'game' | 'statistics' | 'settings' =
    currentScreen === 'statistics' || currentScreen === 'achievements'
      ? 'statistics'
      : currentScreen === 'settings' || currentScreen === 'how_to_play'
        ? 'settings'
        : 'game';

  return (
    <div className="relative z-10 flex min-h-dvh flex-col">
      {/* Compact 3-zone Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050505]/96 pt-safe">
        <div className="mx-auto flex h-13 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onNavigate('game')}
            className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[var(--accent-warm)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--accent-warm)]"
          >
            MindQuest
          </button>

          <nav aria-label="Primary navigation" className="hidden sm:flex items-center gap-6">
            {navItems.map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`text-sm font-semibold whitespace-nowrap shrink-0 transition-colors underline-offset-8 focus-visible:outline-2 focus-visible:outline-[var(--accent-warm)] ${
                    active
                      ? 'text-[var(--accent-warm)] underline'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] focus-visible:outline-2 focus-visible:outline-[var(--accent-warm)]"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenAccount}
              className="inline-flex h-9 max-w-[130px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--accent-warm)]"
            >
              <span className="truncate">{player?.displayName ?? 'Hunter'}</span>
            </button>
          </div>
        </div>
      </header>

      {!isOnline && (
        <div
          role="status"
          className="border-b border-[#FF8C00]/30 bg-[#1F1206] px-4 py-1.5 text-center text-xs font-medium text-[#FFB347]"
        >
          Offline — Reconnect to verify guesses with the server.
        </div>
      )}

      {/* Clean Focused Game Canvas */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 py-4 pb-22 sm:px-6 sm:py-6 lg:px-8 lg:py-8 sm:pb-8">
        {children}
      </main>

      {/* Clean 3-Tab Mobile Bottom Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/10 bg-[#050505]/96 sm:hidden pb-safe"
      >
        <div className="grid grid-cols-3 items-center h-14">
          {navItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  active ? 'text-[var(--accent-warm)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
