import React, { useState } from 'react';
import { BookOpen, RotateCcw, Smartphone, Trash2, Volume2, VolumeX } from 'lucide-react';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ThemeSelector } from '../components/ThemeSelector';
import type { PlayerPreferences, ThemeId } from '../types/game';

interface SettingsScreenProps {
  preferences: PlayerPreferences;
  onUpdatePreferences: (patch: Partial<PlayerPreferences>) => Promise<void>;
  onResetLocalPreferences: () => Promise<void>;
  onResetStatistics: () => Promise<void>;
  onClearHistory: () => Promise<void>;
  onOpenHowToPlay: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  preferences,
  onUpdatePreferences,
  onResetLocalPreferences,
  onResetStatistics,
  onClearHistory,
  onOpenHowToPlay,
}) => {
  const [confirmTarget, setConfirmTarget] = useState<'stats' | 'history' | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const handleConfirmAction = async () => {
    if (!confirmTarget) return;
    setBusy(true);
    try {
      if (confirmTarget === 'stats') {
        await onResetStatistics();
        setStatusNotice('Personal statistics and achievements have been reset.');
      } else {
        await onClearHistory();
        setStatusNotice('Completed game history has been cleared.');
      }
      setStatusError(null);
      setConfirmTarget(null);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to complete the requested action.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 sm:space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
          Settings
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Audio, visual themes, guide, and saved data
        </p>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-4 py-3 text-sm text-[var(--accent-warm)]"
        >
          {statusNotice}
        </div>
      )}
      {statusError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#FF8C00]/40 bg-[#221206] px-4 py-3 text-sm text-[#FFB347]"
        >
          {statusError}
        </div>
      )}

      {/* Theme Selection */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Visual Theme
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Your selected palette persists across sessions.
          </p>
        </div>
        <ThemeSelector
          currentTheme={preferences.theme}
          onSelect={(theme: ThemeId) => void onUpdatePreferences({ theme })}
        />
      </section>

      {/* Audio & Motion + Install & Guide */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        {/* Audio & Motion Controls */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
          Audio &amp; Motion
        </h2>

        <div className="divide-y divide-white/10">
          <div className="flex items-center justify-between gap-4 py-3">
            <div className="flex items-center gap-3">
              {preferences.soundEnabled ? (
                <Volume2 className="h-5 w-5 text-[var(--accent-warm)]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">Sound Effects</p>
                <p className="text-xs text-[var(--text-muted)]">
                  Synthesized arcade cues for guesses, hints, and victory
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.soundEnabled}
              onClick={() => void onUpdatePreferences({ soundEnabled: !preferences.soundEnabled })}
              className={`min-h-[40px] min-w-[76px] rounded-xl px-3 text-xs font-bold transition-colors ${
                preferences.soundEnabled
                  ? 'bg-[var(--accent-orange)] text-[#050505]'
                  : 'border border-white/15 bg-[#0A0A0A] text-[var(--text-muted)]'
              }`}
            >
              {preferences.soundEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Ambient Particles &amp; Effects</p>
              <p className="text-xs text-[var(--text-muted)]">
                Floating golden dust, victory confetti, and radar sweep motion
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.animationsEnabled}
              onClick={() =>
                void onUpdatePreferences({ animationsEnabled: !preferences.animationsEnabled })
              }
              className={`min-h-[40px] min-w-[76px] rounded-xl px-3 text-xs font-bold transition-colors ${
                preferences.animationsEnabled
                  ? 'bg-[var(--accent-orange)] text-[#050505]'
                  : 'border border-white/15 bg-[#0A0A0A] text-[var(--text-muted)]'
              }`}
            >
              {preferences.animationsEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Reduced Motion</p>
              <p className="text-xs text-[var(--text-muted)]">
                Disables continuous mascot floating and radar rotation
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.reducedMotion}
              onClick={() =>
                void onUpdatePreferences({ reducedMotion: !preferences.reducedMotion })
              }
              className={`min-h-[40px] min-w-[76px] rounded-xl px-3 text-xs font-bold transition-colors ${
                preferences.reducedMotion
                  ? 'bg-[var(--accent-orange)] text-[#050505]'
                  : 'border border-white/15 bg-[#0A0A0A] text-[var(--text-muted)]'
              }`}
            >
              {preferences.reducedMotion ? 'On' : 'Off'}
            </button>
          </div>
        </div>
      </section>

      {/* Install & Guide */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Smartphone className="h-5 w-5 text-[var(--accent-gold)]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Install on Android &amp; Mobile
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Install MindQuest as a standalone Progressive Web App from Chrome (&ldquo;Install App&rdquo; / &ldquo;Add to Home screen&rdquo;) or Safari.
              </p>
            </div>
          </div>
          <PWAInstallButton />
        </div>

        <div className="border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onOpenHowToPlay}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#0A0A0A] px-4 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          >
            <BookOpen className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
            <span>Open Game Instructions &amp; Scoring Guide</span>
          </button>
        </div>
      </section>
      </div>

      {/* Data Management */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
          Data &amp; Preferences
        </h2>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <button
            type="button"
            onClick={() => {
              void onResetLocalPreferences().then(() => {
                setStatusNotice('Visual and audio preferences restored to defaults.');
              });
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0A0A0A] px-4 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          >
            <RotateCcw className="h-4 w-4 text-[var(--accent-gold)]" aria-hidden="true" />
            <span>Reset Preferences</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusError(null);
              setConfirmTarget('history');
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0A0A0A] px-4 text-sm font-semibold text-[var(--text-muted)] hover:border-[#FF8C00]/50 hover:text-white"
          >
            <Trash2 className="h-4 w-4 text-[#FF8C00]" aria-hidden="true" />
            <span>Clear Game History</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setStatusError(null);
              setConfirmTarget('stats');
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#C65D00]/50 bg-[#1B0E06] px-4 text-sm font-semibold text-[#FFB347] hover:bg-[#2A1508]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Reset Personal Statistics</span>
          </button>
        </div>
      </section>

      {/* App & Privacy Information */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2 text-xs leading-relaxed text-[var(--text-muted)]">
        <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
          About MindQuest &amp; Privacy
        </h2>
        <p>
          MindQuest — The Secret Hunt generates and validates every secret number exclusively on
          the backend server. Guest profiles use a secure HTTP-only session cookie to keep your
          statistics, achievements, and active rounds persistent without requiring registration.
        </p>
      </section>

      <ConfirmationDialog
        open={confirmTarget !== null}
        title={
          confirmTarget === 'stats'
            ? 'Reset Personal Statistics?'
            : 'Clear Completed Game History?'
        }
        description={
          confirmTarget === 'stats'
            ? 'This permanently erases your win counts, best score, best time, unlocked achievements, and completed game history.'
            : 'This removes your completed expedition logs while keeping your overall summary statistics intact.'
        }
        confirmLabel={confirmTarget === 'stats' ? 'Reset Statistics' : 'Clear History'}
        isBusy={busy}
        onCancel={() => {
          setStatusError(null);
          setConfirmTarget(null);
        }}
        onConfirm={() => void handleConfirmAction()}
      />
    </div>
  );
};
