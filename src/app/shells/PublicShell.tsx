import { useEffect, useId, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useLanguage } from '@/app/Providers';
import { getDefaultHomeForRoles } from '@/app/guards/RequireRole';
import { getButtonClassName } from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import styles from './Shells.module.css';

/**
 * Responsive Web shell for unauthenticated and public marketplace pages
 * matching Figma `2130:3` header and multi-column footer structure.
 */
export function PublicShell() {
  const { language, setLanguage } = useLanguage();
  const { session } = useAuthSession();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileNavId = useId();

  const isAm = language === 'AM';
  const dashboardPath = session.user ? getDefaultHomeForRoles(session.user.roles) : '/';
  const isCustomer = Boolean(session.user?.roles.includes('CUSTOMER'));
  const postJobHref = isCustomer
    ? '/customer/requests/new'
    : '/auth/login?next=%2Fcustomer%2Frequests%2Fnew';

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search, location.hash]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={`lenny-container ${styles.headerInner}`}>
          <Link to="/" className={styles.brand} aria-label="LENNY Home">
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

          <nav className={styles.nav} aria-label="Primary navigation">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`.trim()
              }
            >
              {isAm ? 'መነሻ' : 'Home'}
            </NavLink>
            <NavLink
              to="/providers"
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`.trim()
              }
            >
              {isAm ? 'ባለሙያዎችን ያግኙ' : 'Find Providers'}
            </NavLink>
            <Link to="/#services" className={styles.navLink}>
              {isAm ? 'አገልግሎቶች' : 'Browse Services'}
            </Link>
            <Link to="/#how-it-works" className={styles.navLink}>
              {isAm ? 'አሰራር' : 'How It Works'}
            </Link>
            <NavLink
              to="/support"
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`.trim()
              }
            >
              {isAm ? 'ድጋፍ' : 'Help & Support'}
            </NavLink>
          </nav>

          <div className={styles.actions}>
            <div className={styles.langToggle} role="group" aria-label="Language switcher">
              <button
                type="button"
                aria-pressed={language === 'EN'}
                className={`${styles.langButton} ${language === 'EN' ? styles.langButtonActive : ''}`.trim()}
                onClick={() => setLanguage('EN')}
              >
                EN
              </button>
              <button
                type="button"
                aria-pressed={language === 'AM'}
                className={`${styles.langButton} ${language === 'AM' ? styles.langButtonActive : ''}`.trim()}
                onClick={() => setLanguage('AM')}
              >
                አማ
              </button>
            </div>

            <div className={styles.desktopAuthActions}>
              {session.isAuthenticated ? (
                <Link to={dashboardPath} className={getButtonClassName({ size: 'sm', variant: 'primary' })}>
                  {isAm ? 'የእኔ ቦታ' : 'My Workspace'}
                </Link>
              ) : (
                <>
                  <Link to="/auth/login" className={getButtonClassName({ size: 'sm', variant: 'ghost' })}>
                    {isAm ? 'ግባ' : 'Log In'}
                  </Link>
                  <Link to="/auth/signup" className={getButtonClassName({ size: 'sm', variant: 'primary' })}>
                    {isAm ? 'ተመዝገብ' : 'Sign Up'}
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              className={styles.mobileMenuButton}
              aria-expanded={mobileMenuOpen}
              aria-controls={mobileNavId}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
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
            aria-label="Mobile web navigation"
          >
            <div className={`lenny-container ${styles.mobileDrawerInner}`}>
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `${styles.mobileNavLink} ${isActive ? styles.mobileNavLinkActive : ''}`.trim()
                }
              >
                {isAm ? 'መነሻ' : 'Home'}
              </NavLink>
              <NavLink
                to="/providers"
                className={({ isActive }) =>
                  `${styles.mobileNavLink} ${isActive ? styles.mobileNavLinkActive : ''}`.trim()
                }
              >
                {isAm ? 'ባለሙያዎችን ያግኙ' : 'Find Providers'}
              </NavLink>
              <Link to="/#services" className={styles.mobileNavLink}>
                {isAm ? 'አገልግሎቶች' : 'Browse Services'}
              </Link>
              <Link to="/#how-it-works" className={styles.mobileNavLink}>
                {isAm ? 'አሰራር' : 'How It Works'}
              </Link>
              <NavLink
                to="/support"
                className={({ isActive }) =>
                  `${styles.mobileNavLink} ${isActive ? styles.mobileNavLinkActive : ''}`.trim()
                }
              >
                {isAm ? 'እርዳታ እና ድጋፍ' : 'Help & Support'}
              </NavLink>
              <div className={styles.mobileDrawerActions}>
                {session.isAuthenticated ? (
                  <Link
                    to={dashboardPath}
                    className={getButtonClassName({ fullWidth: true, variant: 'primary' })}
                  >
                    {isAm ? 'የእኔ ቦታ' : 'My Workspace'}
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/auth/login"
                      className={getButtonClassName({ fullWidth: true, variant: 'secondary' })}
                    >
                      {isAm ? 'ግባ' : 'Log In'}
                    </Link>
                    <Link
                      to="/auth/signup"
                      className={getButtonClassName({ fullWidth: true, variant: 'primary' })}
                    >
                      {isAm ? 'ተመዝገብ' : 'Sign Up'}
                    </Link>
                  </>
                )}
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
              <Link to="/" className={styles.footerBrand}>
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
                    {isAm ? 'ባለሙያዎችን ያግኙ' : 'Find Providers'}
                  </Link>
                </li>
                <li>
                  <Link to="/#services" className={styles.footerLink}>
                    {isAm ? 'አገልግሎቶች' : 'Browse Services'}
                  </Link>
                </li>
                <li>
                  <Link to={postJobHref} className={styles.footerLink}>
                    {isAm ? 'ስራ ይለጥፉ' : 'Post a Job'}
                  </Link>
                </li>
              </ul>
            </div>

            <div className={styles.footerCol}>
              <h2 className={styles.footerHeading}>{isAm ? 'ለባለሙያዎች' : 'FOR PROVIDERS'}</h2>
              <ul className={styles.footerList}>
                <li>
                  <Link to="/auth/signup?role=SERVICE_PROVIDER" className={styles.footerLink}>
                    {isAm ? 'ባለሙያ ይሁኑ' : 'Become a Provider'}
                  </Link>
                </li>
                <li>
                  <Link to="/auth/login?next=%2Fprovider%2Fjobs" className={styles.footerLink}>
                    {isAm ? 'ስራዎችን ይመልከቱ' : 'Find Jobs'}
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
                  <Link to="/#trust" className={styles.footerLink}>
                    {isAm ? 'ግላዊነት እና ደህንነት' : 'Trust & Verification'}
                  </Link>
                </li>
                <li>
                  <Link to="/support" className={styles.footerLink}>
                    {isAm ? 'የአገልግሎት ውል' : 'Terms & Privacy'}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className={styles.footerBottom}>
            <span className={styles.footerCopy}>
              © 2026 LENNY. {isAm ? 'መብቱ በህግ የተጠበቀ ነው። አዲስ አበባ፣ ኢትዮጵያ።' : 'All rights reserved. Addis Ababa, Ethiopia.'}
            </span>

            <div className={styles.footerLangGroup} role="group" aria-label="Footer language switcher">
              <span className={styles.footerLangLabel}>{isAm ? 'ቋንቋ:' : 'Language:'}</span>
              <button
                type="button"
                className={`${styles.footerLangBtn} ${language === 'EN' ? styles.footerLangBtnActive : ''}`.trim()}
                onClick={() => setLanguage('EN')}
              >
                English
              </button>
              <span aria-hidden="true" className={styles.footerLangSep}>
                |
              </span>
              <button
                type="button"
                className={`${styles.footerLangBtn} ${language === 'AM' ? styles.footerLangBtnActive : ''}`.trim()}
                onClick={() => setLanguage('AM')}
              >
                አማርኛ
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
