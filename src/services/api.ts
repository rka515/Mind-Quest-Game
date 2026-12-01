import type {
  AchievementItem,
  Difficulty,
  GameSession,
  HintRecord,
  PlayerPreferences,
  PlayerProfile,
  PlayerStatistics,
  RecentGameItem,
} from '../types/game';

export class ApiError extends Error {
  status: number;
  session?: GameSession;

  constructor(message: string, status: number, session?: GameSession) {
    super(message);
    this.status = status;
    this.session = session;
  }
}

// Held strictly in JS memory so iframe third-party cookie restrictions never drop active game sessions
let inMemorySessionToken: string | null = null;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers ?? {});
  headers.set('Content-Type', 'application/json');
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (inMemorySessionToken) {
    headers.set('Authorization', `Bearer ${inMemorySessionToken}`);
  }

  const response = await fetch(`/api${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  let payload: Record<string, unknown> = {};
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    payload = {};
  }

  if (typeof payload.sessionToken === 'string' && payload.sessionToken.length >= 20) {
    inMemorySessionToken = payload.sessionToken;
  }

  if (!response.ok) {
    const message =
      typeof payload.error === 'string'
        ? payload.error
        : 'Unable to communicate with the MindQuest server.';
    throw new ApiError(
      message,
      response.status,
      payload.session as GameSession | undefined
    );
  }

  return payload as T;
}

export const api = {
  getMe: () =>
    request<{ player: PlayerProfile; preferences: PlayerPreferences; sessionToken?: string }>('/auth/me'),

  updateDisplayName: (displayName: string) =>
    request<{ player: PlayerProfile }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ displayName }),
    }),

  register: (username: string, password: string, displayName?: string) =>
    request<{ player: PlayerProfile; sessionToken?: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password, displayName }),
    }),

  login: (username: string, password: string) =>
    request<{ player: PlayerProfile; preferences: PlayerPreferences; sessionToken?: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  logout: () =>
    request<{ player: PlayerProfile; preferences: PlayerPreferences; sessionToken?: string }>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  getActiveSession: () => request<{ session: GameSession | null }>('/game/active'),

  startGame: (difficulty: Difficulty) =>
    request<{ session: GameSession }>('/game/start', {
      method: 'POST',
      body: JSON.stringify({ difficulty }),
    }),

  submitGuess: (sessionId: string, guess: number) =>
    request<{
      session: GameSession;
      lastGuess: {
        guessValue: number;
        result: 'too_low' | 'too_high' | 'correct';
        proximity: 'cold' | 'warm' | 'hot' | 'jackpot';
        trend: 'closer' | 'further' | 'same' | 'first';
      };
    }>('/game/guess', {
      method: 'POST',
      body: JSON.stringify({ sessionId, guess }),
    }),

  requestHint: (sessionId: string) =>
    request<{ hint: HintRecord; session: GameSession }>('/game/hint', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    }),

  getSession: (sessionId: string) =>
    request<{ session: GameSession }>(`/game/session/${encodeURIComponent(sessionId)}`),

  resumeSession: (sessionId: string) =>
    request<{ session: GameSession }>(`/game/session/${encodeURIComponent(sessionId)}/resume`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  abandonSession: (sessionId: string) =>
    request<{ session: GameSession }>(`/game/session/${encodeURIComponent(sessionId)}/abandon`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  finishSessionCheck: (sessionId: string) =>
    request<{ session: GameSession }>(`/game/session/${encodeURIComponent(sessionId)}/finish`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  getStatistics: () =>
    request<{ statistics: PlayerStatistics; recentGames: RecentGameItem[] }>('/statistics'),

  resetStatistics: () =>
    request<{ reset: boolean; statistics: PlayerStatistics; achievements: AchievementItem[] }>(
      '/statistics/reset',
      {
        method: 'POST',
        body: JSON.stringify({ confirm: true }),
      }
    ),

  clearHistory: () =>
    request<{ cleared: boolean }>('/game/history', {
      method: 'DELETE',
      body: JSON.stringify({ confirm: true }),
    }),

  getAchievements: () => request<{ achievements: AchievementItem[] }>('/achievements'),

  getSettings: () => request<{ preferences: PlayerPreferences }>('/settings'),

  updateSettings: (prefs: Partial<PlayerPreferences>) =>
    request<{ preferences: PlayerPreferences }>('/settings', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    }),
};
