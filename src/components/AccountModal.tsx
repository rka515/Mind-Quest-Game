import React, { useState } from 'react';
import { LogIn, LogOut, UserCheck, UserPlus, X } from 'lucide-react';
import type { PlayerProfile } from '../types/game';

interface AccountModalProps {
  open: boolean;
  player: PlayerProfile;
  onClose: () => void;
  onUpdateDisplayName: (name: string) => Promise<void>;
  onRegister: (username: string, password: string, displayName?: string) => Promise<void>;
  onLogin: (username: string, password: string) => Promise<void>;
  onLogout: () => Promise<void>;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  player,
  onClose,
  onUpdateDisplayName,
  onRegister,
  onLogin,
  onLogout,
}) => {
  const [tab, setTab] = useState<'profile' | 'register' | 'login'>('profile');
  const [displayName, setDisplayName] = useState(player.displayName);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onUpdateDisplayName(displayName);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update name.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onRegister(username, password, displayName);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onLogin(username, password);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setError(null);
    setBusy(true);
    try {
      await onLogout();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign out.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-md rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close profile dialog"
          className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <h2 id="account-modal-title" className="font-display text-xl font-bold text-[var(--text-primary)]">
          Explorer Profile
        </h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {player.isGuest
            ? 'Guest mode active · Stats persist automatically on this device'
            : `Signed in as @${player.username}`}
        </p>

        {/* Segmented tabs */}
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-[#0A0A0A] p-1 border border-white/10">
          <button
            type="button"
            onClick={() => {
              setTab('profile');
              setError(null);
            }}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
              tab === 'profile'
                ? 'bg-[var(--bg-surface-elevated)] text-[var(--accent-warm)]'
                : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            Profile
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setError(null);
            }}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
              tab === 'register'
                ? 'bg-[var(--bg-surface-elevated)] text-[var(--accent-warm)]'
                : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            Save Account
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError(null);
            }}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
              tab === 'login'
                ? 'bg-[var(--bg-surface-elevated)] text-[var(--accent-warm)]'
                : 'text-[var(--text-muted)] hover:text-white'
            }`}
          >
            Sign In
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-3 rounded-xl border border-[#FF8C00]/40 bg-[#221206] px-3 py-2 text-xs text-[#FFB347]">
            {error}
          </p>
        )}

        {tab === 'profile' && (
          <form onSubmit={handleSaveName} className="mt-4 space-y-4">
            <div>
              <label htmlFor="player-display-name" className="block text-xs font-medium text-[var(--text-muted)]">
                Display Nickname
              </label>
              <input
                id="player-display-name"
                type="text"
                maxLength={24}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-white/15 bg-[#0A0A0A] px-3.5 text-sm text-white focus:border-[var(--accent-warm)] focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl font-display text-sm font-bold text-[#050505]"
                style={{
                  background: 'linear-gradient(135deg, var(--accent-warm) 0%, var(--accent-orange) 100%)',
                }}
              >
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                <span>{busy ? 'Saving…' : 'Save Nickname'}</span>
              </button>

              {!player.isGuest && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleLogout()}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0A0A0A] text-sm font-semibold text-[var(--text-muted)] hover:text-white"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sign Out to Guest Mode</span>
                </button>
              )}
            </div>
          </form>
        )}

        {tab === 'register' && (
          <form onSubmit={handleRegister} className="mt-4 space-y-3.5">
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              {player.isGuest
                ? 'Claim an optional username to sync your current guest progress across devices.'
                : 'Create a separate explorer account.'}
            </p>
            <div>
              <label htmlFor="reg-username" className="block text-xs font-medium text-[var(--text-muted)]">
                Username
              </label>
              <input
                id="reg-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="letters, numbers, _"
                className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-[#0A0A0A] px-3.5 text-sm text-white focus:border-[var(--accent-warm)] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="reg-password" className="block text-xs font-medium text-[var(--text-muted)]">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="6+ characters"
                className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-[#0A0A0A] px-3.5 text-sm text-white focus:border-[var(--accent-warm)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl font-display text-sm font-bold text-[#050505]"
              style={{
                background: 'linear-gradient(135deg, var(--accent-warm) 0%, var(--accent-orange) 100%)',
              }}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>{busy ? 'Creating…' : 'Save Account'}</span>
            </button>
          </form>
        )}

        {tab === 'login' && (
          <form onSubmit={handleLogin} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="login-username" className="block text-xs font-medium text-[var(--text-muted)]">
                Username
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-[#0A0A0A] px-3.5 text-sm text-white focus:border-[var(--accent-warm)] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-[var(--text-muted)]">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-[#0A0A0A] px-3.5 text-sm text-white focus:border-[var(--accent-warm)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl font-display text-sm font-bold text-[#050505]"
              style={{
                background: 'linear-gradient(135deg, var(--accent-warm) 0%, var(--accent-orange) 100%)',
              }}
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>{busy ? 'Signing In…' : 'Sign In'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
