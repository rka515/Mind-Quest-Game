import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[#1A1409] px-3.5 py-2 text-xs font-semibold text-[var(--accent-warm)] transition-colors hover:bg-[#271E0E] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--accent-warm)]"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        <span>{compact ? 'Install' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-gold)] hover:border-[var(--border-strong)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--accent-warm)]"
        >
          <Smartphone className="h-4 w-4" aria-hidden="true" />
          <span>Install on iOS</span>
        </button>

        {showGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <div className="relative w-full max-w-sm rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close instructions"
                className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
              <h3 id="ios-install-title" className="font-display text-lg font-bold text-[var(--text-primary)]">
                Install MindQuest on iOS
              </h3>
              <ol className="mt-3 space-y-2 text-sm text-[var(--text-muted)] list-decimal list-inside">
                <li>Tap the Share button in Safari&apos;s toolbar.</li>
                <li>Scroll down and choose Add to Home Screen.</li>
                <li>Tap Add to launch MindQuest full screen.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-white/10 text-sm font-semibold text-white hover:bg-white/15"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
