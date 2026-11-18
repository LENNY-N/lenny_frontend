import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { PreferredLanguage } from '@/api/types';
import { AuthSessionProvider } from '@/features/auth/AuthContext';
import type { SessionEndReason } from '@/features/auth/sessionStore';

export interface LanguageContextValue {
  language: PreferredLanguage;
  setLanguage: (lang: PreferredLanguage) => void;
  toggleLanguage: () => void;
}

const LANGUAGE_STORAGE_KEY = 'lenny.web.ui.language';

const LanguageContext = createContext<LanguageContextValue | null>(null);

function loadInitialLanguage(): PreferredLanguage {
  if (typeof window === 'undefined') return 'EN';
  const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  return saved === 'AM' ? 'AM' : 'EN';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<PreferredLanguage>(loadInitialLanguage);

  const setLanguage = useCallback((lang: PreferredLanguage) => {
    setLanguageState(lang);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
      document.documentElement.lang = lang === 'AM' ? 'am' : 'en';
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'EN' ? 'AM' : 'EN');
  }, [language, setLanguage]);

  const value = useMemo(
    () => ({ language, setLanguage, toggleLanguage }),
    [language, setLanguage, toggleLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** Hook accessing global bilingual `EN` / `AM` UI state. */
export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside LanguageProvider.');
  }
  return ctx;
}

/**
 * Combined root providers wiring Language state and AuthSessionProvider with
 * clean login redirect when a refresh token is rejected or an account becomes inactive.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  const navigate = useNavigate();

  const handleSessionExpired = useCallback(
    (reason: SessionEndReason) => {
      navigate('/auth/login', {
        replace: true,
        state: { sessionExpiredReason: reason },
      });
    },
    [navigate],
  );

  return (
    <LanguageProvider>
      <AuthSessionProvider onSessionExpired={handleSessionExpired}>{children}</AuthSessionProvider>
    </LanguageProvider>
  );
}
