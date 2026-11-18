import { createContext, useContext, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { createHttpClient, type HttpClient } from '@/api/httpClient';
import { createAuthService, type AuthService } from './authService';
import {
  createBrowserSessionStorage,
  createSessionStore,
  type SessionEndReason,
  type SessionSnapshot,
  type SessionStore,
} from './sessionStore';

export type { SessionEndReason } from './sessionStore';

export interface AuthContextValue {
  session: SessionSnapshot;
  sessionStore: SessionStore;
  httpClient: HttpClient;
  authService: AuthService;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthSessionProviderProps {
  sessionStore?: SessionStore;
  onSessionExpired?: (reason: SessionEndReason) => void;
  children: ReactNode;
}

/**
 * Provides the singleton {@link SessionStore}, {@link HttpClient} with single-flight refresh,
 * and {@link AuthService} to the React tree.
 */
export function AuthSessionProvider({
  sessionStore: providedStore,
  onSessionExpired,
  children,
}: AuthSessionProviderProps) {
  const onSessionExpiredRef = useRef(onSessionExpired);
  onSessionExpiredRef.current = onSessionExpired;

  const services = useMemo(() => {
    const store =
      providedStore ??
      createSessionStore({
        storage: createBrowserSessionStorage(),
      });
    const httpClient = createHttpClient({
      sessionStore: store,
      onSessionExpired: (reason) => onSessionExpiredRef.current?.(reason),
    });
    const authService = createAuthService({
      httpClient,
      sessionStore: store,
    });
    return { store, httpClient, authService };
  }, [providedStore]);

  const session = useSyncExternalStore(
    services.store.subscribe,
    services.store.getSnapshot,
    services.store.getSnapshot,
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      sessionStore: services.store,
      httpClient: services.httpClient,
      authService: services.authService,
    }),
    [session, services],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Hook returning the active authentication context; must be used within {@link AuthSessionProvider}. */
export function useAuthSession(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuthSession must be used inside AuthSessionProvider.');
  }
  return ctx;
}
