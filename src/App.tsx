import { useCallback, useEffect, useState } from 'react';
import { AccountModal } from './components/AccountModal';
import { AchievementUnlockModal } from './components/AchievementUnlockModal';
import { AmbientParticles } from './components/AmbientParticles';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoadingScreen } from './components/LoadingScreen';
import { OfflineScreen } from './components/OfflineScreen';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { GameScreen } from './screens/GameScreen';
import { HowToPlayScreen } from './screens/HowToPlayScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { StatisticsScreen } from './screens/StatisticsScreen';
import { api, ApiError } from './services/api';
import type {
  AchievementItem,
  Difficulty,
  GameSession,
  PlayerPreferences,
  PlayerProfile,
  PlayerStatistics,
  RecentGameItem,
  ScreenId,
  UnlockedAchievement,
} from './types/game';
import { soundController } from './utils/sound';

const DEFAULT_PREFERENCES: PlayerPreferences = {
  theme: 'golden-night',
  soundEnabled: true,
  animationsEnabled: true,
  reducedMotion: false,
};

function readLocalDifficulty(): Difficulty {
  try {
    const val = window.localStorage.getItem('mq_selected_difficulty');
    if (val === 'easy' || val === 'medium' || val === 'hard' || val === 'extreme') {
      return val;
    }
  } catch {
    // ignore
  }
  return 'medium';
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [screen, setScreen] = useState<ScreenId>('game');
  const [loading, setLoading] = useState(true);
  const [bootOffline, setBootOffline] = useState(false);

  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [preferences, setPreferences] = useState<PlayerPreferences>(DEFAULT_PREFERENCES);
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>(readLocalDifficulty);
  const [activeSession, setActiveSession] = useState<GameSession | null>(null);

  const [statistics, setStatistics] = useState<PlayerStatistics | null>(null);
  const [recentGames, setRecentGames] = useState<RecentGameItem[]>([]);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);

  const [isStarting, setIsStarting] = useState(false);
  const [isSubmittingGuess, setIsSubmittingGuess] = useState(false);
  const [isRequestingHint, setIsRequestingHint] = useState(false);
  const [gameApiError, setGameApiError] = useState<string | null>(null);

  const [accountOpen, setAccountOpen] = useState(false);
  const [unlockedModalQueue, setUnlockedModalQueue] = useState<UnlockedAchievement[]>([]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', preferences.theme);
    document.documentElement.setAttribute(
      'data-reduced-motion',
      preferences.reducedMotion ? 'true' : 'false'
    );
    soundController.setEnabled(preferences.soundEnabled);
  }, [preferences]);

  const refreshPlayerMeta = useCallback(async () => {
    const [statsRes, achRes] = await Promise.all([api.getStatistics(), api.getAchievements()]);
    setStatistics(statsRes.statistics);
    setRecentGames(statsRes.recentGames);
    setAchievements(achRes.achievements);
  }, []);

  const bootstrapApp = useCallback(async () => {
    setLoading(true);
    setBootOffline(false);
    const initialDiff = readLocalDifficulty();

    try {
      const meRes = await api.getMe();
      setPlayer(meRes.player);
      setPreferences(meRes.preferences);

      const [activeRes] = await Promise.all([api.getActiveSession(), refreshPlayerMeta()]);

      if (activeRes.session && activeRes.session.status === 'active') {
        setActiveSession(activeRes.session);
        setSelectedDifficulty(activeRes.session.difficulty);
      } else {
        // Auto-initialize a live game session so the user can guess immediately
        const started = await api.startGame(initialDiff);
        setActiveSession(started.session);
        setSelectedDifficulty(started.session.difficulty);
      }
    } catch (err) {
      setBootOffline(true);
      setGameApiError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to the MindQuest server.'
      );
    } finally {
      setLoading(false);
    }
  }, [refreshPlayerMeta]);

  useEffect(() => {
    void bootstrapApp();
  }, [bootstrapApp]);

  const startFreshGame = async (difficulty: Difficulty) => {
    if (isStarting) return;
    setIsStarting(true);
    setGameApiError(null);
    setSelectedDifficulty(difficulty);
    try {
      window.localStorage.setItem('mq_selected_difficulty', difficulty);
    } catch {
      // ignore
    }

    try {
      const { session } = await api.startGame(difficulty);
      setActiveSession(session);
      setScreen('game');
      soundController.play('click');
    } catch (err) {
      setGameApiError(
        err instanceof Error ? err.message : 'Unable to start a new game right now.'
      );
    } finally {
      setIsStarting(false);
    }
  };

  const handleNavigate = (next: 'game' | 'statistics' | 'settings') => {
    soundController.play('click');
    setGameApiError(null);
    setScreen(next);
    if (next === 'statistics') {
      void refreshPlayerMeta().catch(() => {});
    }
    if (next === 'game' && !activeSession) {
      void startFreshGame(selectedDifficulty);
    }
  };

  const handleSubmitGuess = async (guessValue: number) => {
    if (isSubmittingGuess) return;
    setIsSubmittingGuess(true);
    setGameApiError(null);

    try {
      // Recover gracefully if session isn't initialized yet
      let targetSession = activeSession;
      if (!targetSession || targetSession.status !== 'active') {
        const started = await api.startGame(selectedDifficulty);
        targetSession = started.session;
        setActiveSession(targetSession);
      }

      const res = await api.submitGuess(targetSession.id, guessValue);
      setActiveSession(res.session);

      if (res.session.status === 'won') {
        soundController.play('victory');
        if (
          res.session.newlyUnlockedAchievements &&
          res.session.newlyUnlockedAchievements.length > 0
        ) {
          window.setTimeout(() => soundController.play('achievement'), 420);
          setUnlockedModalQueue(res.session.newlyUnlockedAchievements);
        }
        void refreshPlayerMeta().catch(() => {});
      } else if (res.session.status === 'lost') {
        soundController.play('game_over');
        void refreshPlayerMeta().catch(() => {});
      } else if (res.lastGuess.proximity === 'hot') {
        soundController.play('hot');
      } else if (res.lastGuess.trend === 'closer') {
        soundController.play('closer');
      } else if (res.lastGuess.result === 'too_low') {
        soundController.play('too_low');
      } else {
        soundController.play('too_high');
      }
    } catch (err) {
      if (err instanceof ApiError && err.session) {
        setActiveSession(err.session);
      }
      setGameApiError(err instanceof Error ? err.message : 'Unable to submit guess.');
    } finally {
      setIsSubmittingGuess(false);
    }
  };

  const handleRequestHint = async () => {
    if (!activeSession || isRequestingHint) return;
    setIsRequestingHint(true);
    setGameApiError(null);
    try {
      const res = await api.requestHint(activeSession.id);
      setActiveSession(res.session);
      soundController.play('hint');
    } catch (err) {
      if (err instanceof ApiError && err.session) {
        setActiveSession(err.session);
      }
      setGameApiError(err instanceof Error ? err.message : 'No hint available right now.');
    } finally {
      setIsRequestingHint(false);
    }
  };

  const handleTimeExpired = async () => {
    if (!activeSession || activeSession.status !== 'active') return;
    try {
      const res = await api.finishSessionCheck(activeSession.id);
      setActiveSession(res.session);
      if (res.session.status === 'lost') {
        soundController.play('game_over');
        void refreshPlayerMeta().catch(() => {});
      }
    } catch {
      // ignore transient network check
    }
  };

  const handleAbandonGame = async () => {
    if (!activeSession || activeSession.status !== 'active') return;
    setGameApiError(null);
    try {
      const res = await api.abandonSession(activeSession.id);
      setActiveSession(res.session);
      soundController.play('game_over');
      void refreshPlayerMeta().catch(() => {});
    } catch (err) {
      setGameApiError(err instanceof Error ? err.message : 'Unable to end this round right now.');
    }
  };

  const handleUpdatePreferences = async (patch: Partial<PlayerPreferences>) => {
    const optimistic = { ...preferences, ...patch };
    setPreferences(optimistic);
    try {
      const res = await api.updateSettings(patch);
      setPreferences(res.preferences);
    } catch {
      // keep optimistic state
    }
  };

  const handleResetLocalPreferences = async () => {
    try {
      window.localStorage.removeItem('mq_selected_difficulty');
    } catch {
      // ignore
    }
    setSelectedDifficulty('medium');
    await handleUpdatePreferences(DEFAULT_PREFERENCES);
  };

  const handleResetStatistics = async () => {
    const res = await api.resetStatistics();
    setStatistics(res.statistics);
    setAchievements(res.achievements);
    setRecentGames([]);
  };

  const handleClearHistory = async () => {
    await api.clearHistory();
    setRecentGames([]);
  };

  const handleUpdateDisplayName = async (displayName: string) => {
    const res = await api.updateDisplayName(displayName);
    setPlayer(res.player);
  };

  const handleRegister = async (username: string, password: string, displayName?: string) => {
    const res = await api.register(username, password, displayName);
    setPlayer(res.player);
    await refreshPlayerMeta();
  };

  const handleLogin = async (username: string, password: string) => {
    const res = await api.login(username, password);
    setPlayer(res.player);
    setPreferences(res.preferences);
    const activeRes = await api.getActiveSession();
    if (activeRes.session && activeRes.session.status === 'active') {
      setActiveSession(activeRes.session);
    } else {
      const started = await api.startGame(selectedDifficulty);
      setActiveSession(started.session);
    }
    await refreshPlayerMeta();
  };

  const handleLogout = async () => {
    const res = await api.logout();
    setPlayer(res.player);
    setPreferences(res.preferences);
    const started = await api.startGame(selectedDifficulty);
    setActiveSession(started.session);
    await refreshPlayerMeta();
  };

  return (
    <ErrorBoundary>
      <AmbientParticles
        enabled={preferences.animationsEnabled}
        reducedMotion={preferences.reducedMotion}
      />

      <AppShell
        currentScreen={screen}
        soundEnabled={preferences.soundEnabled}
        player={player}
        isOnline={isOnline}
        onNavigate={handleNavigate}
        onToggleSound={() => {
          const next = !preferences.soundEnabled;
          void handleUpdatePreferences({ soundEnabled: next });
          if (next) {
            soundController.setEnabled(true);
            soundController.play('click');
          }
        }}
        onOpenAccount={() => setAccountOpen(true)}
      >
        {loading ? (
          <LoadingScreen />
        ) : bootOffline && !player ? (
          <OfflineScreen onRetry={() => void bootstrapApp()} />
        ) : screen === 'statistics' ? (
          <StatisticsScreen
            statistics={statistics}
            recentGames={recentGames}
            achievements={achievements}
            loading={false}
            onStartPlaying={() => setScreen('game')}
          />
        ) : screen === 'how_to_play' ? (
          <HowToPlayScreen
            onBack={() => setScreen('settings')}
            onStartPlaying={() => {
              setScreen('game');
              if (!activeSession || activeSession.status !== 'active') {
                void startFreshGame(selectedDifficulty);
              }
            }}
          />
        ) : screen === 'settings' ? (
          <SettingsScreen
            preferences={preferences}
            onUpdatePreferences={handleUpdatePreferences}
            onResetLocalPreferences={handleResetLocalPreferences}
            onResetStatistics={handleResetStatistics}
            onClearHistory={handleClearHistory}
            onOpenHowToPlay={() => setScreen('how_to_play')}
          />
        ) : !isOnline && activeSession?.status === 'active' ? (
          <OfflineScreen
            onRetry={() =>
              void api
                .getSession(activeSession.id)
                .then((r) => setActiveSession(r.session))
                .catch(() => {})
            }
            hasCachedData
            onContinueOfflineView={() => setScreen('statistics')}
          />
        ) : (
          <GameScreen
            session={activeSession}
            selectedDifficulty={selectedDifficulty}
            animationsEnabled={preferences.animationsEnabled}
            reducedMotion={preferences.reducedMotion}
            isStarting={isStarting}
            isSubmittingGuess={isSubmittingGuess}
            isRequestingHint={isRequestingHint}
            apiError={gameApiError}
            onClearApiError={() => setGameApiError(null)}
            onChangeDifficulty={startFreshGame}
            onSubmitGuess={handleSubmitGuess}
            onRequestHint={handleRequestHint}
            onTimeExpired={handleTimeExpired}
            onRestartGame={() => startFreshGame(activeSession?.difficulty ?? selectedDifficulty)}
            onAbandonGame={handleAbandonGame}
            onViewStats={() => handleNavigate('statistics')}
          />
        )}
      </AppShell>

      {player && (
        <AccountModal
          open={accountOpen}
          player={player}
          onClose={() => setAccountOpen(false)}
          onUpdateDisplayName={handleUpdateDisplayName}
          onRegister={handleRegister}
          onLogin={handleLogin}
          onLogout={handleLogout}
        />
      )}

      <AchievementUnlockModal
        achievements={unlockedModalQueue}
        onClose={() => setUnlockedModalQueue([])}
      />
    </ErrorBoundary>
  );
}
