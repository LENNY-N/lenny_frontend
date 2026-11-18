import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
} from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useLanguage } from '@/app/Providers';
import { Badge, Button } from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import styles from './Shells.module.css';

export interface AdminNavCounts {
  pendingVerifications?: number;
  activeJobs?: number;
  openModeration?: number;
}

export interface AdminShellContextValue {
  navCounts: AdminNavCounts;
  setNavCounts: (counts: AdminNavCounts) => void;
}

const AdminShellContext = createContext<AdminShellContextValue>({
  navCounts: {},
  setNavCounts: () => {},
});

/**
 * Allows mounted admin pages to update sidebar badge counts without triggering
 * duplicate background queries inside `AdminShell`.
 */
export function useAdminShell(): AdminShellContextValue {
  return useContext(AdminShellContext);
}

interface AdminNavIconProps {
  kind: 'overview' | 'users' | 'verifications' | 'jobs' | 'payments' | 'support' | 'notifications' | 'settings';
}

function AdminNavIcon({ kind }: AdminNavIconProps) {
  switch (kind) {
    case 'overview':
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <rect x="2.5" y="2.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="11.5" y="2.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="2.5" y="11.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="11.5" y="11.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'users':
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="8" cy="6.5" r="3" stroke="currentColor" strokeWidth="1.6" />
          <path d="M2.5 16.5C2.5 13.7 4.9 12 8 12C11.1 12 13.5 13.7 13.5 16.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M14.5 5.5C15.9 5.9 16.8 7.1 16.8 8.5C16.8 9.9 15.9 11.1 14.5 11.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'verifications':
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M10 2.5L16.5 5V9.8C16.5 13.9 13.7 16.8 10 17.8C6.3 16.8 3.5 13.9 3.5 9.8V5L10 2.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M7.2 10L9.2 12L13 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'jobs':
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <rect x="2.5" y="6" width="15" height="10.5" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M7 6V4.5C7 3.7 7.7 3 8.5 3H11.5C12.3 3 13 3.7 13 4.5V6" stroke="currentColor" strokeWidth="1.6" />
          <path d="M2.5 10.5H17.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'payments':
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <rect x="2.5" y="4.5" width="15" height="11" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M2.5 8.5H17.5" stroke="currentColor" strokeWidth="1.6" />
          <path d="M6 12.5H9.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'support':
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M4 10C4 6.7 6.7 4 10 4C13.3 4 16 6.7 16 10V13.5C16 14.3 15.3 15 14.5 15H13V10.5H16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7 15H5.5C4.7 15 4 14.3 4 13.5V10.5H7V15Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'notifications':
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M15 7.5C15 4.74 12.76 2.5 10 2.5C7.24 2.5 5 4.74 5 7.5C5 12.1 3 13.75 3 13.75H17C17 13.75 15 12.1 15 7.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11.44 16.5C11.15 17 10.61 17.3 10 17.3C9.39 17.3 8.85 17 8.56 16.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'settings':
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="2.8" stroke="currentColor" strokeWidth="1.6" />
          <path d="M10 3V4.8M10 15.2V17M3 10H4.8M15.2 10H17M5.05 5.05L6.3 6.3M13.7 13.7L14.95 14.95M14.95 5.05L13.7 6.3M6.3 13.7L5.05 14.95" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
  }
}

function deriveAdminDisplayName(email: string | undefined): string {
  if (!email) return 'Administrator';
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
  return label.slice(0, 2).toUpperCase() || 'AD';
}

function getBreadcrumbTitle(pathname: string, isAm: boolean): string {
  if (pathname.startsWith('/admin/verifications')) {
    return isAm ? 'መድረክ › የማረጋገጫ ግምገማ' : 'Platform › Verification Review Queue';
  }
  if (pathname.startsWith('/admin/jobs')) {
    return isAm ? 'መድረክ › የስራ እና ቀጠሮ ክትትል' : 'Platform › Jobs & Bookings Operations';
  }
  if (pathname.startsWith('/admin/users')) {
    return isAm ? 'መድረክ › የመለያዎች አስተዳደር' : 'Platform › Accounts & Status Operations';
  }
  if (pathname.startsWith('/admin/payments')) {
    return isAm ? 'መድረክ › የማስታወቂያ ክፍያዎች' : 'Platform › Posting Fee Metrics';
  }
  if (pathname.startsWith('/admin/support')) {
    return isAm ? 'መድረክ › ድጋፍ እና ሪፖርቶች' : 'Platform › Support & Moderation';
  }
  if (pathname.startsWith('/admin/settings')) {
    return isAm ? 'መድረክ › ምድቦች እና ቅንብሮች' : 'Platform › Categories & Settings';
  }
  if (pathname.startsWith('/notifications')) {
    return isAm ? 'መድረክ › ማሳወቂያዎች' : 'Platform › Notifications';
  }
  return isAm ? 'መድረክ › የአስተዳዳሪ ዳሽቦርድ' : 'Platform › Admin Dashboard';
}

/**
 * Administration Console shell matching Figma `2130:5601` 240px sidebar + translucent header,
 * with responsive tablet/mobile drawer navigation below 1280px.
 */
export function AdminShell() {
  const { language, setLanguage } = useLanguage();
  const { session, authService } = useAuthSession();
  const location = useLocation();
  const isAm = language === 'AM';

  const [navCounts, setNavCountsState] = useState<AdminNavCounts>({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerId = useId();

  const setNavCounts = useCallback((counts: AdminNavCounts) => {
    setNavCountsState(counts);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const adminName = deriveAdminDisplayName(session.user?.email);
  const initials = getInitials(adminName);

  const navItems: Array<{
    to: string;
    label: string;
    end: boolean;
    icon: AdminNavIconProps['kind'];
    count?: number;
  }> = [
    { to: '/admin', label: isAm ? 'አጠቃላይ እይታ' : 'Overview', end: true, icon: 'overview' },
    { to: '/admin/users', label: isAm ? 'ተጠቃሚዎች' : 'Users', end: false, icon: 'users' },
    {
      to: '/admin/verifications',
      label: isAm ? 'ማረጋገጫዎች' : 'Verifications',
      end: false,
      icon: 'verifications',
      count: navCounts.pendingVerifications,
    },
    {
      to: '/admin/jobs',
      label: isAm ? 'ስራዎች' : 'Jobs',
      end: false,
      icon: 'jobs',
      count: navCounts.activeJobs,
    },
    {
      to: '/admin/payments',
      label: isAm ? 'የማስታወቂያ ክፍያዎች' : 'Posting Fees',
      end: false,
      icon: 'payments',
    },
    {
      to: '/admin/support',
      label: isAm ? 'ድጋፍ እና ክትትል' : 'Support & Moderation',
      end: false,
      icon: 'support',
      count: navCounts.openModeration,
    },
    {
      to: '/notifications',
      label: isAm ? 'ማሳወቂያዎች' : 'Notifications',
      end: false,
      icon: 'notifications',
    },
    { to: '/admin/settings', label: isAm ? 'ቅንብሮች' : 'Settings', end: false, icon: 'settings' },
  ];

  const renderSidebarBody = (navLabel: string) => (
    <>
      <div>
        <div className={styles.adminSidebarHeader}>
          <Link to="/admin" className={styles.brand} aria-label="LENNY Admin Console Home">
            <span className={styles.brandMark} aria-hidden="true">
              L
            </span>
            <span className={styles.brandWordmark}>LENNY</span>
          </Link>
          <Badge tone="info">CONSOLE</Badge>
        </div>

        <nav className={styles.adminSidebarNav} aria-label={navLabel}>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `${styles.adminNavItem} ${isActive ? styles.adminNavItemActive : ''}`.trim()
              }
            >
              <span className={styles.adminNavLabelGroup}>
                <AdminNavIcon kind={item.icon} />
                <span>{item.label}</span>
              </span>
              {typeof item.count === 'number' && item.count > 0 ? (
                <span className={styles.adminNavCount}>{item.count}</span>
              ) : null}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className={styles.adminSidebarFooter}>
        <div className={styles.adminIdentityCard}>
          <span className={styles.profileMonogram} aria-hidden="true">
            {initials}
          </span>
          <div className={styles.adminIdentityMeta}>
            <span className={styles.adminIdentityName}>{adminName}</span>
            {session.user?.email ? (
              <span className={styles.adminIdentityEmail}>{session.user.email}</span>
            ) : null}
          </div>
        </div>
        <Button size="sm" variant="danger" fullWidth onClick={() => void authService.logout()}>
          {isAm ? 'ውጣ' : 'Log Out'}
        </Button>
      </div>
    </>
  );

  const contextValue = useMemo<AdminShellContextValue>(
    () => ({ navCounts, setNavCounts }),
    [navCounts, setNavCounts],
  );

  return (
    <AdminShellContext.Provider value={contextValue}>
      <div className={styles.adminLayout}>
        <aside className={styles.adminSidebar} aria-label="Admin Console navigation">
          {renderSidebarBody('Primary admin sections')}
        </aside>

        {drawerOpen ? (
          <div
            className={styles.adminDrawerBackdrop}
            role="presentation"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setDrawerOpen(false);
              }
            }}
          >
            <div
              id={drawerId}
              className={styles.adminDrawerPanel}
              role="dialog"
              aria-modal="true"
              aria-label="Admin Console navigation drawer"
            >
              {renderSidebarBody('Mobile admin sections')}
            </div>
          </div>
        ) : null}

        <div className={styles.adminMainCol}>
          <header className={styles.adminHeader}>
            <div className={styles.adminHeaderLeft}>
              <button
                type="button"
                className={styles.adminDrawerTrigger}
                aria-expanded={drawerOpen}
                aria-controls={drawerId}
                aria-label={drawerOpen ? 'Close admin navigation' : 'Open admin navigation'}
                onClick={() => setDrawerOpen((prev) => !prev)}
              >
                <span aria-hidden="true" className={styles.hamburgerIcon}>
                  <span />
                  <span />
                  <span />
                </span>
              </button>
              <span className={styles.adminBreadcrumb}>
                {getBreadcrumbTitle(location.pathname, isAm)}
              </span>
            </div>

            <div className={styles.adminHeaderRight}>
              <Badge tone="success" className={styles.adminStatusPill}>
                {isAm ? 'ሲስተም ንቁ · አዲስ አበባ' : 'System Active · Addis Ababa HQ'}
              </Badge>

              <Link
                to="/notifications"
                className={styles.bellButton}
                aria-label={isAm ? 'ማሳወቂያዎች' : 'Notifications'}
                title={isAm ? 'ማሳወቂያዎች' : 'Notifications'}
              >
                <AdminNavIcon kind="notifications" />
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
            </div>
          </header>

          <main className={styles.adminMain}>
            <Outlet />
          </main>
        </div>
      </div>
    </AdminShellContext.Provider>
  );
}
