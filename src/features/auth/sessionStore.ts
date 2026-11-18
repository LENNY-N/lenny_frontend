import type { AccountResponse, AccountRole, AuthResponse } from '@/api/types';

export type SessionEndReason =
  | 'manual_logout'
  | 'identity.invalid_refresh_token'
  | 'identity.account_inactive'
  | 'session_expired';

export interface SessionSnapshot {
  isAuthenticated: boolean;
  accessToken: string | null;
  accessTokenExpiresAt: string | null;
  refreshToken: string | null;
  refreshTokenExpiresAt: string | null;
  user: AccountResponse | null;
  lastClearedReason: SessionEndReason | null;
}

export interface SessionStorageAdapter {
  load(): Omit<SessionSnapshot, 'isAuthenticated' | 'lastClearedReason'> | null;
  save(state: Omit<SessionSnapshot, 'isAuthenticated' | 'lastClearedReason'> | null): void;
}

const DEFAULT_STORAGE_KEY = 'lenny.web.auth.session';

/**
 * Creates a sessionStorage-backed persistence adapter for browser sessions.
 * Refresh tokens are never logged and pending Google tokens remain in memory only.
 */
export function createBrowserSessionStorage(
  storage: Storage | undefined = typeof window !== 'undefined' ? window.sessionStorage : undefined,
): SessionStorageAdapter {
  return {
    load() {
      if (!storage) return null;
      try {
        const raw = storage.getItem(DEFAULT_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<
          Omit<SessionSnapshot, 'isAuthenticated' | 'lastClearedReason'>
        >;
        if (!parsed.accessToken || !parsed.refreshToken || !parsed.user) {
          return null;
        }
        return {
          accessToken: parsed.accessToken,
          accessTokenExpiresAt: parsed.accessTokenExpiresAt ?? null,
          refreshToken: parsed.refreshToken,
          refreshTokenExpiresAt: parsed.refreshTokenExpiresAt ?? null,
          user: parsed.user,
        };
      } catch {
        return null;
      }
    },
    save(state) {
      if (!storage) return;
      try {
        if (!state) {
          storage.removeItem(DEFAULT_STORAGE_KEY);
        } else {
          storage.setItem(DEFAULT_STORAGE_KEY, JSON.stringify(state));
        }
      } catch {
        // Ignore storage quota or private-mode restrictions safely.
      }
    },
  };
}

export interface SessionStore {
  getSnapshot(): SessionSnapshot;
  subscribe(listener: () => void): () => void;
  setSession(authResponse: AuthResponse): void;
  updateUser(user: AccountResponse): void;
  clearSession(reason?: SessionEndReason): void;
  setPendingGoogleIdToken(idToken: string | null): void;
  getPendingGoogleIdToken(): string | null;
  hasRole(role: AccountRole): boolean;
}

export interface CreateSessionStoreOptions {
  storage?: SessionStorageAdapter;
}

/**
 * Observable authentication store keeping tokens, authenticated user metadata,
 * and memory-only pending Google link ID tokens synchronized across React and the HTTP client.
 */
export function createSessionStore(options: CreateSessionStoreOptions = {}): SessionStore {
  const storage = options.storage;
  const persisted = storage?.load() ?? null;

  let snapshot: SessionSnapshot = persisted
    ? {
        ...persisted,
        isAuthenticated: Boolean(persisted.accessToken && persisted.user),
        lastClearedReason: null,
      }
    : {
        isAuthenticated: false,
        accessToken: null,
        accessTokenExpiresAt: null,
        refreshToken: null,
        refreshTokenExpiresAt: null,
        user: null,
        lastClearedReason: null,
      };

  // Pending Google ID token is held strictly in memory for explicit account linking.
  let pendingGoogleIdToken: string | null = null;
  const listeners = new Set<() => void>();

  const emit = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  return {
    getSnapshot() {
      return snapshot;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setSession(authResponse) {
      const next = {
        accessToken: authResponse.accessToken,
        accessTokenExpiresAt: authResponse.accessTokenExpiresAt,
        refreshToken: authResponse.refreshToken,
        refreshTokenExpiresAt: authResponse.refreshTokenExpiresAt,
        user: authResponse.user,
      };
      snapshot = {
        ...next,
        isAuthenticated: true,
        lastClearedReason: null,
      };
      storage?.save(next);
      emit();
    },
    updateUser(user) {
      if (!snapshot.isAuthenticated) return;
      const next = {
        accessToken: snapshot.accessToken,
        accessTokenExpiresAt: snapshot.accessTokenExpiresAt,
        refreshToken: snapshot.refreshToken,
        refreshTokenExpiresAt: snapshot.refreshTokenExpiresAt,
        user,
      };
      snapshot = {
        ...snapshot,
        user,
      };
      storage?.save(next);
      emit();
    },
    clearSession(reason = 'manual_logout') {
      snapshot = {
        isAuthenticated: false,
        accessToken: null,
        accessTokenExpiresAt: null,
        refreshToken: null,
        refreshTokenExpiresAt: null,
        user: null,
        lastClearedReason: reason,
      };
      pendingGoogleIdToken = null;
      storage?.save(null);
      emit();
    },
    setPendingGoogleIdToken(idToken) {
      pendingGoogleIdToken = idToken;
    },
    getPendingGoogleIdToken() {
      return pendingGoogleIdToken;
    },
    hasRole(role) {
      return Boolean(snapshot.user?.roles.includes(role));
    },
  };
}
