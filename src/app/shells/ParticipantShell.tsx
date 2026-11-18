import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { isApiError } from '@/api/problemDetail';
import type { NotificationResponse, PageResponse } from '@/api/types';
import { useLanguage } from '@/app/Providers';
import { Button } from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import styles from './Shells.module.css';

export interface ParticipantShellContextValue {
  unreadNotificationCount: number;
  setUnreadNotificationCount: (count: number) => void;
  participantDisplayName: string | null;
  setParticipantDisplayName: (name: string | null) => void;
}

const ParticipantShellContext = createContext<ParticipantShellContextValue>({
  unreadNotificationCount: 0,
  setUnreadNotificationCount: () => {},
  participantDisplayName: null,
  setParticipantDisplayName: () => {},
});

/**
 * Allows mounted participant pages (`CustomerHomePage`, `CustomerOnboardingPage`, etc.)
 * to update header unread notification badges and display names without firing duplicate
 * unmocked background requests in `ParticipantShell`.
 */
export function useParticipantShell(): ParticipantShellContextValue {
  return useContext(ParticipantShellContext);
}

function getEmailPrefix(email: string | undefined): string {
  if (!email) return 'Account';
  const prefix = email.split('@')[0]?.trim();
  return prefix && prefix.length > 0 ? prefix : email;
}

function getInitials(label: string): string {
  const parts = label
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]!.charAt(0)}${parts[1]!.charAt(0)}`.toUpperCase();
  }
  return label.slice(0, 2).toUpperCase() || 'LN';
}

/**
 * Responsive authenticated Web shell shared across Customer Web and Service Provider Web workspaces,
 * matching Figma Customer Home (`2130:466`) top navigation bar and 4-column footer.
 */
export function ParticipantShell() {
  const { language, setLanguage } = useLanguage();
  const { session, authService, httpClient } = useAuthSession();
  const location = useLocation();
  const isAm = language === 'AM';
  const isProvider = Boolean(session.user?.roles.includes('SERVICE_PROVIDER'));
  const homePath = isProvider ? '/provider' : '/customer';
  const profileSetupPath = isProvider ? '/provider/profile' : '/customer/onboarding/profile';

  const [unreadNotificationCount, setUnreadNotificationCountState] = useState(0);
  const [participantDisplayName, setParticipantDisplayNameState] = useState<string | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const profileMenuRef = useRef<HTMLDivElement>(null);
  const pollingPausedRef = useRef(false);
  const mobileNavId = useId();
  const profileMenuId = useId();

  const setUnreadNotificationCount = useCallback((count: number) => {
    setUnreadNotificationCountState(Math.max(0, count));
  }, []);

  const setParticipantDisplayName = useCallback((name: string | null) => {
    setParticipantDisplayNameState(name && name.trim().length > 0 ? name.trim() : null);
  }, []);

  const displayName = participantDisplayName ?? getEmailPrefix(session.user?.email);
  const initials = getInitials(displayName);

  useEffect(() => {
    pollingPausedRef.current = false;
  }, [session.accessToken]);

  useEffect(() => {
    if (!session.isAuthenticated || session.user?.status !== 'ACTIVE') {
      return;
    }

    let cancelled = false;
    let activeController: AbortController | null = null;

    const pollUnreadNotifications = async () => {
      if (
        cancelled ||
        pollingPausedRef.current ||
        typeof document === 'undefined' ||
        document.visibilityState === 'hidden'
      ) {
        return;
      }

      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;

      try {
        const res = await httpClient.get<PageResponse<NotificationResponse>>(
          '/me/notifications',
          {
            auth: 'bearer',
            query: { unreadOnly: true, page: 0, size: 20 },
            signal: controller.signal,
          },
        );
        if (!cancelled && !controller.signal.aborted) {
          setUnreadNotificationCount(res.totalItems);
        }
      } catch (err) {
        if (controller.signal.aborted || cancelled) {
          return;
        }
        if (isApiError(err) && err.status === 401) {
          pollingPausedRef.current = true;
        }
      }
    };

    const intervalId = window.setInterval(() => {
      void pollUnreadNotifications();
    }, 30_000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !pollingPausedRef.current) {
        void pollUnreadNotifications();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      cancelled = true;
      activeController?.abort();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [httpClient, session.isAuthenticated, session.user?.status, setUnreadNotificationCount]);

  useEffect(() => {
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!profileMenuOpen && !mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (
        profileMenuOpen &&
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [profileMenuOpen, mobileMenuOpen]);

  const contextValue = useMemo<ParticipantShellContextValue>(
    () => ({
      unreadNotificationCount,
      setUnreadNotificationCount,
      participantDisplayName,
      setParticipantDisplayName,
    }),
    [
      unreadNotificationCount,
      setUnreadNotificationCount,
      participantDisplayName,
      setParticipantDisplayName,
    ],
  );

  const navItems = isProvider
    ? [
        { to: '/provider', label: isAm ? 'መነሻ' : 'Home', end: true },
        { to: '/provider/jobs', label: isAm ? 'ስራዎችን ያግኙ' : 'Find Jobs', end: false },
        {
          to: '/provider/proposals',
          label: isAm ? 'ግብዣዎች እና ሀሳቦች' : 'Invitations & Proposals',
          end: false,
        },
        { to: '/messages', label: isAm ? 'መልዕክቶች' : 'Messages', end: false },
      ]
    : [
        { to: '/customer', label: isAm ? 'መነሻ' : 'Home', end: true },
        { to: '/providers', label: isAm ? 'ባለሙያዎችን ያግኙ' : 'Find Providers', end: false },
        { to: '/customer/jobs', label: isAm ? 'የእኔ ስራዎች' : 'My Jobs', end: false },
        { to: '/messages', label: isAm ? 'መልዕክቶች' : 'Messages', end: false },
      ];

  const unreadLabel =
    unreadNotificationCount > 0
      ? isAm
        ? `${unreadNotificationCount} ያልተነበቡ ማሳወቂያዎች`
        : `${unreadNotificationCount} unread notifications`
      : undefined;

  return (
    <ParticipantShellContext.Provider value={contextValue}>
      <div className={styles.shell}>
        <header className={styles.header}>
          <div className={`lenny-container ${styles.headerInner}`}>
            <Link to={homePath} className={styles.brand} aria-label="LENNY Workspace Home">
              <img
                src="/assets/brand-logo.png"
                alt=""
                width={32}
                height={32}
                className={styles.brandImage}
              />
              <span className={styles.brandTextGroup}>
                <span className={styles.brandWordmark}>LENNY</span>
                <span className={styles.brandLocality}>
                  {isAm ? 'አዲስ አበባ' : 'ADDIS ABABA'}
                </span>
              </span>
            </Link>

            <nav className={styles.nav} aria-label="Workspace navigation">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `${styles.participantNavLink} ${
                      isActive ? styles.participantNavLinkActive : ''
                    }`.trim()
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className={styles.actions}>
              <Link
                to="/notifications"
                className={styles.bellButton}
                aria-label={isAm ? 'ማሳወቂያዎች' : 'Notifications'}
                title={isAm ? 'ማሳወቂያዎች' : 'Notifications'}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 20 20"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M15 7.5C15 4.74 12.76 2.5 10 2.5C7.24 2.5 5 4.74 5 7.5C5 12.1 3 13.75 3 13.75H17C17 13.75 15 12.1 15 7.5Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M11.44 16.5C11.15 17 10.61 17.3 10 17.3C9.39 17.3 8.85 17 8.56 16.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {unreadNotificationCount > 0 ? (
                  <span className={styles.bellBadge} aria-label={unreadLabel}>
                    {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                  </span>
                ) : null}
              </Link>

              <div className={styles.langToggle} role="group" aria-label="Language switcher">
                <button
                  type="button"
                  aria-pressed={language === 'EN'}
                  className={`${styles.langButton} ${
                    language === 'EN' ? styles.langButtonActive : ''
                  }`.trim()}
                  onClick={() => setLanguage('EN')}
                >
                  EN
                </button>
                <button
                  type="button"
                  aria-pressed={language === 'AM'}
                  className={`${styles.langButton} ${
                    language === 'AM' ? styles.langButtonActive : ''
                  }`.trim()}
                  onClick={() => setLanguage('AM')}
                >
                  አማ
                </button>
              </div>

              <div className={styles.desktopAuthActions} ref={profileMenuRef}>
                <div className={styles.profileMenuWrap}>
                  <button
                    type="button"
                    className={styles.profileTrigger}
                    aria-expanded={profileMenuOpen}
                    aria-haspopup="menu"
                    aria-controls={profileMenuId}
                    onClick={() => setProfileMenuOpen((prev) => !prev)}
                  >
                    <span className={styles.profileMonogram} aria-hidden="true">
                      {initials}
                    </span>
                    <span className={styles.profileName}>{displayName}</span>
                    <span className={styles.profileChevron} aria-hidden="true">
                      ▾
                    </span>
                  </button>

                  {profileMenuOpen ? (
                    <div
                      id={profileMenuId}
                      role="menu"
                      aria-label="Account menu"
                      className={styles.profileDropdown}
                    >
                      <div className={styles.profileMenuHeader}>
                        <p className={styles.profileMenuTitle}>{displayName}</p>
                        {session.user?.email ? (
                          <p className={styles.profileMenuEmail}>{session.user.email}</p>
                        ) : null}
                      </div>

                      <Link
                        to={profileSetupPath}
                        role="menuitem"
                        className={styles.profileMenuLink}
                      >
                        {isAm ? 'መገለጫ እና ማረጋገጫ' : 'Profile & Verification'}
                      </Link>
                      {isProvider ? (
                        <Link
                          to="/provider/availability"
                          role="menuitem"
                          className={styles.profileMenuLink}
                        >
                          {isAm ? 'ሳምንታዊ የስራ ሰዓት' : 'Weekly Availability'}
                        </Link>
                      ) : null}
                      <Link to="/settings" role="menuitem" className={styles.profileMenuLink}>
                        {isAm ? 'የመለያ ቅንብሮች' : 'Account Settings'}
                      </Link>
                      <Link to="/support" role="menuitem" className={styles.profileMenuLink}>
                        {isAm ? 'እርዳታ እና ድጋፍ' : 'Help & Support'}
                      </Link>
                      <div className={styles.profileMenuDivider} />
                      <button
                        type="button"
                        role="menuitem"
                        className={styles.profileMenuButton}
                        onClick={() => void authService.logout()}
                      >
                        {isAm ? 'ውጣ' : 'Log Out'}
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>

              <button
                type="button"
                className={styles.mobileMenuButton}
                aria-expanded={mobileMenuOpen}
                aria-controls={mobileNavId}
                aria-label={mobileMenuOpen ? 'Close workspace menu' : 'Open workspace menu'}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
              >
                <span aria-hidden="true" className={styles.hamburgerIcon}>
                  <span />
                  <span />
                  <span />
                </span>
              </button>
            </div>
          </div>

          {mobileMenuOpen ? (
            <nav
              id={mobileNavId}
              className={styles.mobileDrawer}
              aria-label="Mobile workspace navigation"
            >
              <div className={`lenny-container ${styles.mobileDrawerInner}`}>
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `${styles.mobileNavLink} ${isActive ? styles.mobileNavLinkActive : ''}`.trim()
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
                <NavLink
                  to="/notifications"
                  className={({ isActive }) =>
                    `${styles.mobileNavLink} ${styles.mobileNavLinkBetween} ${
                      isActive ? styles.mobileNavLinkActive : ''
                    }`.trim()
                  }
                >
                  <span>{isAm ? 'ማሳወቂያዎች' : 'Notifications'}</span>
                  {unreadNotificationCount > 0 ? (
                    <span className={styles.notifBadge} aria-label={unreadLabel}>
                      {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                    </span>
                  ) : null}
                </NavLink>
                <NavLink
                  to={profileSetupPath}
                  className={({ isActive }) =>
                    `${styles.mobileNavLink} ${isActive ? styles.mobileNavLinkActive : ''}`.trim()
                  }
                >
                  {isAm ? 'መገለጫ እና ማረጋገጫ' : 'Profile & Verification'}
                </NavLink>
                {isProvider ? (
                  <NavLink
                    to="/provider/availability"
                    className={({ isActive }) =>
                      `${styles.mobileNavLink} ${isActive ? styles.mobileNavLinkActive : ''}`.trim()
                    }
                  >
                    {isAm ? 'ሳምንታዊ የስራ ሰዓት' : 'Weekly Availability'}
                  </NavLink>
                ) : null}
                <NavLink
                  to="/settings"
                  className={({ isActive }) =>
                    `${styles.mobileNavLink} ${isActive ? styles.mobileNavLinkActive : ''}`.trim()
                  }
                >
                  {isAm ? 'የመለያ ቅንብሮች' : 'Account Settings'}
                </NavLink>
                <NavLink
                  to="/support"
                  className={({ isActive }) =>
                    `${styles.mobileNavLink} ${isActive ? styles.mobileNavLinkActive : ''}`.trim()
                  }
                >
                  {isAm ? 'እርዳታ እና ድጋፍ' : 'Help & Support'}
                </NavLink>

                <div className={styles.mobileDrawerActions}>
                  <Button
                    size="sm"
                    variant="secondary"
                    fullWidth
                    onClick={() => void authService.logout()}
                  >
                    {isAm ? 'ውጣ' : 'Log Out'}
                  </Button>
                </div>
              </div>
            </nav>
          ) : null}
        </header>

        <main className={styles.main}>
          <Outlet />
        </main>

        <footer className={styles.footer}>
          <div className={`lenny-container ${styles.footerStack}`}>
            <div className={styles.footerGrid}>
              <div className={styles.footerBrandCol}>
                <Link to={homePath} className={styles.footerBrand}>
                  <img
                    src="/assets/brand-logo.png"
                    alt=""
                    width={32}
                    height={32}
                    className={styles.brandImage}
                  />
                  <span className={styles.footerBrandTitle}>LENNY</span>
                </Link>
                <p className={styles.footerBrandDesc}>
                  {isAm
                    ? 'ደንበኞችን በአዲስ አበባ ከሚገኙ የተመረጡ ባለሙያዎች ጋር ያገናኛል።'
                    : 'Connecting customers with skilled service providers across Addis Ababa.'}
                </p>
              </div>

              <div className={styles.footerCol}>
                <h2 className={styles.footerHeading}>{isAm ? 'ያስሱ' : 'EXPLORE'}</h2>
                <ul className={styles.footerList}>
                  <li>
                    <Link to="/providers" className={styles.footerLink}>
                      {isAm ? 'የባለሙያዎች ማውጫ' : 'Provider Directory'}
                    </Link>
                  </li>
                  <li>
                    <Link to="/#services" className={styles.footerLink}>
                      {isAm ? 'አገልግሎቶች' : 'Browse Services'}
                    </Link>
                  </li>
                  <li>
                    <Link
                      to={isProvider ? '/provider/jobs' : '/customer/jobs'}
                      className={styles.footerLink}
                    >
                      {isAm ? 'ስራዎች እና ቀጠሮዎች' : 'Jobs & Bookings'}
                    </Link>
                  </li>
                </ul>
              </div>

              <div className={styles.footerCol}>
                <h2 className={styles.footerHeading}>{isAm ? 'የስራ ቦታ' : 'WORKSPACE'}</h2>
                <ul className={styles.footerList}>
                  <li>
                    <Link to={profileSetupPath} className={styles.footerLink}>
                      {isAm ? 'መገለጫ እና ማረጋገጫ' : 'Profile & Verification'}
                    </Link>
                  </li>
                  <li>
                    <Link to="/messages" className={styles.footerLink}>
                      {isAm ? 'መልዕክቶች' : 'Messages'}
                    </Link>
                  </li>
                  <li>
                    <Link to="/notifications" className={styles.footerLink}>
                      {isAm ? 'ማሳወቂያዎች' : 'Notifications'}
                    </Link>
                  </li>
                </ul>
              </div>

              <div className={styles.footerCol}>
                <h2 className={styles.footerHeading}>{isAm ? 'ድጋፍ' : 'SUPPORT'}</h2>
                <ul className={styles.footerList}>
                  <li>
                    <Link to="/support" className={styles.footerLink}>
                      {isAm ? 'እርዳታ እና ድጋፍ' : 'Help & Support'}
                    </Link>
                  </li>
                  <li>
                    <Link to="/settings" className={styles.footerLink}>
                      {isAm ? 'የመለያ ቅንብሮች' : 'Account Settings'}
                    </Link>
                  </li>
                  <li>
                    <Link to="/#trust" className={styles.footerLink}>
                      {isAm ? 'ግላዊነት እና ውሎች' : 'Terms & Privacy'}
                    </Link>
                  </li>
                </ul>
              </div>
            </div>

            <div className={styles.footerBottom}>
              <span className={styles.footerCopy}>
                © 2026 LENNY.{' '}
                {isAm
                  ? 'መብቱ በህግ የተጠበቀ ነው። አዲስ አበባ፣ ኢትዮጵያ።'
                  : 'All rights reserved. Addis Ababa, Ethiopia.'}
              </span>

              <div className={styles.footerLangGroup} role="group" aria-label="Footer language switcher">
                <span className={styles.footerLangLabel}>{isAm ? 'ቋንቋ:' : 'Language:'}</span>
                <button
                  type="button"
                  className={`${styles.footerLangBtn} ${
                    language === 'EN' ? styles.footerLangBtnActive : ''
                  }`.trim()}
                  onClick={() => setLanguage('EN')}
                >
                  English
                </button>
                <span aria-hidden="true" className={styles.footerLangSep}>
                  |
                </span>
                <button
                  type="button"
                  className={`${styles.footerLangBtn} ${
                    language === 'AM' ? styles.footerLangBtnActive : ''
                  }`.trim()}
                  onClick={() => setLanguage('AM')}
                >
                  አማርኛ
                </button>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </ParticipantShellContext.Provider>
  );
}
