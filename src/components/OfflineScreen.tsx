import React from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { NoxMascot } from './NoxMascot';

interface OfflineScreenProps {
  onRetry: () => void;
  hasCachedData?: boolean;
  onContinueOfflineView?: () => void;
}

export const OfflineScreen: React.FC<OfflineScreenProps> = ({
  onRetry,
  hasCachedData = false,
  onContinueOfflineView,
}) => {
  return (
    <div className="mx-auto flex min-h-[65dvh] w-full max-w-lg flex-col items-center justify-center gap-6 px-4 text-center">
      <NoxMascot
        mood="encouraging"
        size="md"
        message="Signal lost! MindQuest verifies secret numbers on the server so every hunt stays fair."
      />

      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4 w-full">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-strong)] bg-[#1A120A]">
          <WifiOff className="h-6 w-6 text-[var(--accent-orange)]" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            You Are Offline
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            Connect to the internet to start or continue a server-verified hunt. Your saved
            statistics and active game session remain safely preserved on the server.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onRetry}
            className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl px-5 font-display text-sm font-bold text-[#050505]"
            style={{
              background: 'linear-gradient(135deg, var(--accent-warm) 0%, var(--accent-orange) 100%)',
            }}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry Connection</span>
          </button>

          {hasCachedData && onContinueOfflineView && (
            <button
              type="button"
              onClick={onContinueOfflineView}
              className="flex min-h-[46px] flex-1 items-center justify-center rounded-xl border border-white/15 bg-[#0A0A0A] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-white/5"
            >
              View App Shell
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
