import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { hasProblemCode } from '@/api/problemDetail';
import type { AccountRole } from '@/api/types';
import { useLanguage } from '@/app/Providers';
import { getDefaultHomeForRoles } from '@/app/guards/RequireRole';
import { Button, Input, ProblemAlert } from '@/design-system/components';
import { getSafeRedirectPath } from '@/features/marketplace/utils';
import { useAuthSession } from './AuthContext';
import { acquireGoogleIdToken } from './googleIdToken';
import styles from './AuthPage.module.css';

export type AuthMode = 'login' | 'signup' | 'link-google';

export interface AuthPageProps {
  mode: AuthMode;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const E164_PHONE_REGEX = /^\+[1-9][0-9]{7,14}$/;

interface FieldErrors {
  email?: string;
  password?: string;
  phone?: string;
}

/**
 * Authentication experience for `/auth/login`, `/auth/signup`, and `/auth/link-google`
 * matching Figma `2130:288` with strict OpenAPI & Google linking compliance.
 */
export function AuthPage({ mode }: AuthPageProps) {
  const { language, setLanguage } = useLanguage();
  const { session, sessionStore, authService } = useAuthSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const isAm = language === 'AM';
  const roleParam = searchParams.get('role');
  const nextParam = searchParams.get('next');
  const locationState = location.state as {
    from?: { pathname?: string; search?: string };
    sessionExpiredReason?: string;
  } | null;

  const stateRedirect = locationState?.from?.pathname
    ? `${locationState.from.pathname}${locationState.from.search ?? ''}`
    : null;
  const safeNextPath = getSafeRedirectPath(nextParam) ?? getSafeRedirectPath(stateRedirect);

  const [selectedRole, setSelectedRole] = useState<Exclude<AccountRole, 'ADMIN'>>(
    roleParam === 'SERVICE_PROVIDER' ? 'SERVICE_PROVIDER' : 'CUSTOMER',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<unknown>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const handledAuthNavigationRef = useRef(false);

  useEffect(() => {
    if (roleParam === 'SERVICE_PROVIDER') {
      setSelectedRole('SERVICE_PROVIDER');
    } else if (roleParam === 'CUSTOMER') {
      setSelectedRole('CUSTOMER');
    }
  }, [roleParam]);

  useEffect(() => {
    setFieldErrors({});
    setApiError(null);
  }, [mode]);

  // Redirect already-authenticated visitors cleanly away from /auth/login or /auth/signup
  // without overriding explicit post-registration onboarding redirects.
  if (
    mode !== 'link-google' &&
    session.isAuthenticated &&
    session.user &&
    !isSubmitting &&
    !isGoogleLoading &&
    !handledAuthNavigationRef.current
  ) {
    const target = safeNextPath ?? getDefaultHomeForRoles(session.user.roles);
    return <Navigate to={target} replace />;
  }

  const pendingGoogleToken = sessionStore.getPendingGoogleIdToken();

  const validateForm = (): boolean => {
    const errors: FieldErrors = {};
    const trimmedEmail = email.trim();

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = isAm
        ? 'እባክዎ ትክክለኛ የኢሜይል አድራሻ ያስገቡ።'
        : 'Please enter a valid email address.';
    }

    if (mode === 'signup') {
      if (password.length < 12 || password.length > 128) {
        errors.password = isAm
          ? 'የይለፍ ቃል ከ12 እስከ 128 ቁምፊዎች መሆን አለበት።'
          : 'Password must be between 12 and 128 characters.';
      }
      if (selectedRole === 'SERVICE_PROVIDER' && phone.trim().length > 0) {
        if (!E164_PHONE_REGEX.test(phone.trim())) {
          errors.phone = isAm
            ? 'ስልክ ቁጥር በE.164 ቅርጸት መሆን አለበት (ለምሳሌ +251911234567)።'
            : 'Phone number must be in E.164 format (e.g. +251911234567).';
        }
      }
    } else if (password.length === 0) {
      errors.password = isAm ? 'የይለፍ ቃልዎን ያስገቡ።' : 'Please enter your password.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setApiError(null);
    if (!validateForm()) return;

    handledAuthNavigationRef.current = true;
    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        const authRes = await authService.login({ email, password });
        const destination = safeNextPath ?? getDefaultHomeForRoles(authRes.user.roles);
        navigate(destination, { replace: true });
      } else if (mode === 'signup') {
        if (selectedRole === 'CUSTOMER') {
          await authService.registerCustomer({ email, password });
          navigate(safeNextPath ?? '/customer', { replace: true });
        } else {
          await authService.registerServiceProvider({
            email,
            password,
            phone: phone.trim() ? phone.trim() : undefined,
          });
          navigate(safeNextPath ?? '/provider/onboarding/profile', { replace: true });
        }
      } else {
        const authRes = await authService.login({ email, password });
        await authService.linkGoogleIdentity();
        const destination = safeNextPath ?? getDefaultHomeForRoles(authRes.user.roles);
        navigate(destination, { replace: true });
      }
    } catch (err) {
      handledAuthNavigationRef.current = false;
      setApiError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setApiError(null);
    setFieldErrors({});
    handledAuthNavigationRef.current = true;
    setIsGoogleLoading(true);
    try {
      const idToken = await acquireGoogleIdToken();
      const authRes = await authService.authenticateWithGoogle({
        idToken,
        requestedRole: mode === 'signup' ? selectedRole : undefined,
        phone:
          mode === 'signup' && selectedRole === 'SERVICE_PROVIDER' && phone.trim()
            ? phone.trim()
            : undefined,
      });
      const destination =
        safeNextPath ??
        (mode === 'signup' && selectedRole === 'SERVICE_PROVIDER'
          ? '/provider/onboarding/profile'
          : getDefaultHomeForRoles(authRes.user.roles));
      navigate(destination, { replace: true });
    } catch (err) {
      handledAuthNavigationRef.current = false;
      if (hasProblemCode(err, 'identity.google_account_link_required')) {
        navigate(`/auth/link-google${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ''}`, {
          replace: true,
        });
        return;
      }
      setApiError(err);
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const modeQuery = nextParam ? `?next=${encodeURIComponent(nextParam)}` : '';

  return (
    <div className={styles.pageShell}>
      {/* Minimal Glass Header (Figma 2130:289) */}
      <header className={styles.header}>
        <div className={`lenny-container ${styles.headerInner}`}>
          <Link to="/" className={styles.brand}>
            <img src="/assets/brand-logo.png" alt="" width={32} height={32} />
            <span className={styles.brandText}>LENNY</span>
          </Link>

          <Link to="/" className={styles.backLink}>
            <span aria-hidden="true">←</span>
            <span>{isAm ? 'ወደ መነሻ ይመለሱ' : 'Back to Home'}</span>
          </Link>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.cardWrapper}>
          <div className={styles.masterCard}>
            {/* Left Brand & Value Panel (Figma 2130:303) */}
            <aside className={styles.leftPanel} aria-label="LENNY Addis Ababa overview">
              <div className={styles.glowOrbTop} aria-hidden="true" />
              <div className={styles.glowOrbBottom} aria-hidden="true" />

              <div className={styles.localityBlock}>
                <span className={styles.localityPill}>
                  <span className={styles.localityDot} aria-hidden="true" />
                  <span>{isAm ? 'የባለሙያዎች ገበያ' : 'SKILLED SERVICES MARKETPLACE'}</span>
                </span>
                <p className={styles.localityCity}>Addis Ababa • አዲስ አበባ</p>
              </div>

              <div className={styles.valueBlock}>
                <h1 className={styles.leftTitle}>
                  {isAm
                    ? 'ለእያንዳንዱ ስራ ትክክለኛውን ባለሙያ ያግኙ'
                    : 'Find the Right Professional for Every Job'}
                </h1>
                <p className={styles.leftSubtitle}>
                  {isAm
                    ? 'በመድረኩ ከተገመገሙ ባለሙያዎች ጋር ይገናኙ፣ የETB የዋጋ ሀሳቦችን ያወዳድሩ እና ስራዎን በግልጽነት ያስተዳድሩ።'
                    : 'Connect with platform-reviewed service providers, compare transparent ETB proposals, and coordinate bookings reliably.'}
                </p>

                <ul className={styles.bullets}>
                  <li className={styles.bulletItem}>
                    <span className={styles.bulletIcon} aria-hidden="true">✓</span>
                    <span>
                      {isAm
                        ? 'በሁሉም 11 የአዲስ አበባ ክፍለ ከተሞች (ቦሌ፣ የካ፣ ቂርቆስ እና ሌሎችም)'
                        : 'Platform-reviewed professionals across all 11 sub-cities (Bole, Yeka, Kirkos & more)'}
                    </span>
                  </li>
                  <li className={styles.bulletItem}>
                    <span className={styles.bulletIcon} aria-hidden="true">✓</span>
                    <span>
                      {isAm
                        ? 'ግልጽ የETB የዋጋ ሀሳቦች ከቀጠሮ ማረጋገጫ በፊት'
                        : 'Transparent ETB proposals agreed before booking confirmation'}
                    </span>
                  </li>
                  <li className={styles.bulletItem}>
                    <span className={styles.bulletIcon} aria-hidden="true">✓</span>
                    <span>
                      {isAm
                        ? 'የተደራጁ ግብዣዎች፣ ትክክለኛ ግምገማዎች እና ቀጥተኛ የውስጥ መልእክት'
                        : 'Structured proposals, real ratings & direct in-app coordination'}
                    </span>
                  </li>
                </ul>
              </div>

              <div className={styles.leftTrustFooter}>
                <div className={styles.avatarCluster} aria-hidden="true">
                  <span className={styles.clusterChipMint}>EB</span>
                  <span className={styles.clusterChipAqua}>TA</span>
                  <span className={styles.clusterChipLight}>MG</span>
                </div>
                <div>
                  <p className={styles.footerStatTitle}>
                    {isAm ? 'የአዲስ አበባ የአካባቢ ባለሙያዎች መድረክ' : 'Built for Addis Ababa Skilled Trades'}
                  </p>
                  <p className={styles.footerStatSub}>
                    {isAm
                      ? 'ኤሌክትሪክ፣ ቧንቧ፣ እንጨት ስራ እና ጥገና'
                      : 'Electricians, Plumbers, Carpenters & HVAC'}
                  </p>
                </div>
              </div>
            </aside>

            {/* Right Interactive Auth Panel (Figma 2130:354) */}
            <section className={styles.rightPanel}>
              {mode !== 'link-google' ? (
                <div className={styles.modeSwitcher} role="navigation" aria-label="Authentication mode">
                  <Link
                    to={`/auth/login${modeQuery}`}
                    className={`${styles.modeTab} ${mode === 'login' ? styles.modeTabActive : ''}`.trim()}
                  >
                    {isAm ? 'ግባ' : 'Log In'}
                  </Link>
                  <Link
                    to={`/auth/signup${modeQuery}`}
                    className={`${styles.modeTab} ${mode === 'signup' ? styles.modeTabActive : ''}`.trim()}
                  >
                    {isAm ? 'ተመዝገብ' : 'Sign Up'}
                  </Link>
                </div>
              ) : null}

              <div className={styles.formHeader}>
                <h2 className={styles.formTitle}>
                  {mode === 'login'
                    ? isAm
                      ? 'እንኳን ደህና መጡ'
                      : 'Welcome Back'
                    : mode === 'signup'
                      ? isAm
                        ? 'አዲስ መለያ ይፍጠሩ'
                        : 'Create Your Account'
                      : isAm
                        ? 'የGoogle መለያዎን ያገናኙ'
                        : 'Link Your Google Account'}
                </h2>
                <p className={styles.formSubtitle}>
                  {mode === 'login'
                    ? isAm
                      ? 'ቀጠሮዎችን እና የዋጋ ሀሳቦችን ለማስተዳደር ይግቡ።'
                      : 'Log in to manage appointments, proposals, or continue service requests.'
                    : mode === 'signup'
                      ? isAm
                        ? 'ሚናዎን ይምረጡ እና በLENNY አዲስ አበባ ይጀምሩ።'
                        : 'Select your role and register with your email and a strong password.'
                      : isAm
                        ? 'ይህ ኢሜይል ቀድሞ ተመዝግቧል። Googleን ለማገናኘት በመጀመሪያ በይለፍ ቃልዎ ይግቡ።'
                        : 'An account with this email already exists. Log in with your password to link Google explicitly.'}
                </p>
              </div>

              {locationState?.sessionExpiredReason && !apiError ? (
                <div className={styles.noticeBanner} role="status">
                  {locationState.sessionExpiredReason === 'identity.account_inactive'
                    ? 'Your session ended because the account is currently inactive.'
                    : 'Your previous session expired. Please log in again.'}
                </div>
              ) : null}

              {mode === 'link-google' && !pendingGoogleToken ? (
                <div className={styles.noticeBanner} role="status">
                  No pending Google credential is present in memory.{' '}
                  <Link to="/auth/login" className={styles.inlineLink}>
                    Return to Log In
                  </Link>{' '}
                  and select Continue with Google again.
                </div>
              ) : null}

              {apiError ? (
                <div className={styles.alertSlot}>
                  <ProblemAlert error={apiError} fallbackTitle="Authentication failed" />
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className={styles.form} noValidate>
                {mode === 'signup' ? (
                  <div className={styles.roleField}>
                    <span className={styles.roleLabel} id="account-role-label">
                      {isAm ? 'የመለያ አይነት' : 'Account Role'}
                    </span>
                    <div
                      className={styles.roleGrid}
                      role="radiogroup"
                      aria-labelledby="account-role-label"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={selectedRole === 'CUSTOMER'}
                        className={`${styles.roleOption} ${
                          selectedRole === 'CUSTOMER' ? styles.roleOptionActive : ''
                        }`.trim()}
                        onClick={() => setSelectedRole('CUSTOMER')}
                      >
                        <span className={styles.roleTitle}>
                          {isAm ? 'ደንበኛ' : 'Customer'}
                        </span>
                        <span className={styles.roleDesc}>
                          {isAm ? 'ባለሙያ ይቅጠሩ / ስራ ይለጥፉ' : 'Hire & post jobs'}
                        </span>
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={selectedRole === 'SERVICE_PROVIDER'}
                        className={`${styles.roleOption} ${
                          selectedRole === 'SERVICE_PROVIDER' ? styles.roleOptionActive : ''
                        }`.trim()}
                        onClick={() => setSelectedRole('SERVICE_PROVIDER')}
                      >
                        <span className={styles.roleTitle}>
                          {isAm ? 'አገልግሎት ሰጪ' : 'Service Provider'}
                        </span>
                        <span className={styles.roleDesc}>
                          {isAm ? 'ሀሳብ ያቅርቡ / ስራ ያግኙ' : 'Offer skilled trades'}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : null}

                <Input
                  type="email"
                  name="email"
                  autoComplete="email"
                  label={isAm ? 'የኢሜይል አድራሻ' : 'Email Address'}
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={fieldErrors.email}
                />

                <div className={styles.passwordGroup}>
                  <div className={styles.passwordInputWrap}>
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      label={isAm ? 'የይለፍ ቃል' : 'Password'}
                      placeholder={
                        mode === 'signup'
                          ? 'At least 12 characters'
                          : 'Enter your security password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      error={fieldErrors.password}
                    />
                    <button
                      type="button"
                      className={styles.visibilityBtn}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                {mode === 'signup' && selectedRole === 'SERVICE_PROVIDER' ? (
                  <Input
                    type="tel"
                    name="phone"
                    autoComplete="tel"
                    label={isAm ? 'ስልክ ቁጥር (አማራጭ)' : 'Phone Number (Optional)'}
                    placeholder="+251911234567"
                    hint="E.164 format (e.g. +251911234567)"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    error={fieldErrors.phone}
                  />
                ) : null}

                {mode === 'login' ? (
                  <div className={styles.loginMetaRow}>
                    <span className={styles.sessionStatus}>
                      <span className={styles.sessionDot} aria-hidden="true" />
                      <span>
                        {isAm ? 'የመድረኩ መግቢያ የተጠበቀ ነው' : 'Platform Session Secured'}
                      </span>
                    </span>
                    <Link to="/support" className={styles.supportInlineLink}>
                      {isAm ? 'የመለያ እገዛ' : 'Account Assistance'}
                    </Link>
                  </div>
                ) : null}

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  fullWidth
                  isLoading={isSubmitting}
                  disabled={isGoogleLoading || (mode === 'link-google' && !pendingGoogleToken)}
                >
                  {mode === 'login'
                    ? isAm
                      ? 'ወደ LENNY ይግቡ'
                      : 'Log In to LENNY'
                    : mode === 'signup'
                      ? selectedRole === 'SERVICE_PROVIDER'
                        ? isAm
                          ? 'የባለሙያ መለያ ይፍጠሩ'
                          : 'Create Provider Account'
                        : isAm
                          ? 'የደንበኛ መለያ ይፍጠሩ'
                          : 'Create Customer Account'
                      : isAm
                        ? 'ይግቡ እና Google ያገናኙ'
                        : 'Log In & Link Google'}
                </Button>
              </form>

              {mode !== 'link-google' ? (
                <>
                  <div className={styles.divider} role="separator">
                    <span className={styles.dividerLine} />
                    <span className={styles.dividerText}>
                      {isAm ? 'ወይም በዚህ ይቀጥሉ' : 'OR CONTINUE WITH'}
                    </span>
                    <span className={styles.dividerLine} />
                  </div>

                  <button
                    type="button"
                    className={styles.googleButton}
                    onClick={() => {
                      void handleGoogleSignIn();
                    }}
                    disabled={isSubmitting || isGoogleLoading}
                  >
                    <img src="/assets/google-icon.svg" alt="" width={20} height={20} />
                    <span>{isAm ? 'በGoogle ይቀጥሉ' : 'Continue with Google'}</span>
                  </button>

                  <p className={styles.switchPrompt}>
                    {mode === 'login' ? (
                      <>
                        {isAm ? 'መለያ የለዎትም? ' : "Don't have an account yet? "}
                        <Link to={`/auth/signup${modeQuery}`} className={styles.inlineLink}>
                          {isAm ? 'በነጻ ይመዝገቡ' : 'Sign Up for free'}
                        </Link>
                      </>
                    ) : (
                      <>
                        {isAm ? 'መለያ አለዎት? ' : 'Already have an account? '}
                        <Link to={`/auth/login${modeQuery}`} className={styles.inlineLink}>
                          {isAm ? 'ይግቡ' : 'Log In'}
                        </Link>
                      </>
                    )}
                  </p>
                </>
              ) : null}
            </section>
          </div>

          {/* Trust Sub-Bar (Figma 2130:431) */}
          <div className={styles.trustSubBar}>
            <span>256-bit TLS Encrypted Authentication</span>
            <div className={styles.trustSubBarRight}>
              <span>SMS verification compatible with Ethio Telecom &amp; Safaricom ET</span>
              <span aria-hidden="true">•</span>
              <Link to="/support" className={styles.trustHelpLink}>
                Need Help? →
              </Link>
            </div>
          </div>
        </div>
      </main>

      {/* Minimal Auth Footer (Figma 2130:447) */}
      <footer className={styles.footer}>
        <div className={`lenny-container ${styles.footerInner}`}>
          <div className={styles.langRow} role="group" aria-label="Language switcher">
            <button
              type="button"
              className={`${styles.langBtn} ${language === 'EN' ? styles.langBtnActive : ''}`.trim()}
              onClick={() => setLanguage('EN')}
            >
              English
            </button>
            <span aria-hidden="true">|</span>
            <button
              type="button"
              className={`${styles.langBtn} ${language === 'AM' ? styles.langBtnActive : ''}`.trim()}
              onClick={() => setLanguage('AM')}
            >
              አማርኛ
            </button>
          </div>

          <div className={styles.footerMeta}>
            <span>© 2026 LENNY. All rights reserved. Addis Ababa, Ethiopia.</span>
            <Link to="/support" className={styles.footerSupportLink}>
              Help &amp; Support
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
