import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatEtb } from '@/api/money';
import type {
  CategoryResponse,
  CustomerBookingResponse,
  CustomerOnboardingStatusResponse,
  CustomerProfileResponse,
  CustomerServiceRequestResponse,
  NotificationResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import { useParticipantShell } from '@/app/shells/ParticipantShell';
import {
  Badge,
  type BadgeTone,
  Button,
  Card,
  EmptyState,
  getButtonClassName,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { getCategoryIconPath, getLocalizedCategoryName } from '@/features/marketplace/utils';
import { createCustomerDashboardService } from './customerDashboardService';
import styles from './CustomerHomePage.module.css';

function getEmailPrefix(email: string | undefined): string {
  if (!email) return 'Customer';
  return email.split('@')[0] || email;
}

function getStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'CONFIRMED':
    case 'COMPLETED':
    case 'OPEN':
    case 'APPROVED':
      return 'success';
    case 'IN_PROGRESS':
    case 'COMPLETION_PENDING':
    case 'PROVIDER_SELECTED':
      return 'brand';
    case 'AWAITING_POSTING_FEE':
    case 'UNDER_REVIEW':
    case 'PENDING':
      return 'warning';
    case 'CANCELLED':
    case 'REJECTED':
      return 'danger';
    default:
      return 'neutral';
  }
}

function formatDateDisplay(iso: string, isAm: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatBudgetSummary(req: CustomerServiceRequestResponse): string | null {
  if (req.budgetMin !== null && req.budgetMax !== null) {
    return `${formatEtb(req.budgetMin)} – ${formatEtb(req.budgetMax)}`;
  }
  if (req.budgetMin !== null) {
    return `From ${formatEtb(req.budgetMin)}`;
  }
  if (req.budgetMax !== null) {
    return `Up to ${formatEtb(req.budgetMax)}`;
  }
  return null;
}

function resolveCategoryLabel(
  categoryId: string,
  allCategories: CategoryResponse[],
  language: 'EN' | 'AM',
  fallback: string,
): string {
  for (const cat of allCategories) {
    if (cat.id === categoryId) {
      return getLocalizedCategoryName(cat, language);
    }
    for (const sub of cat.subcategories) {
      if (sub.id === categoryId) {
        return getLocalizedCategoryName(sub, language);
      }
    }
  }
  return fallback;
}

function resolveNotificationTarget(item: NotificationResponse): string {
  const entityId = item.relatedEntityId;
  switch (item.relatedEntityType?.toUpperCase()) {
    case 'BOOKING':
      return entityId ? `/customer/bookings/${encodeURIComponent(entityId)}` : '/customer/jobs';
    case 'REQUEST':
    case 'SERVICE_REQUEST':
      return entityId ? `/customer/requests/${encodeURIComponent(entityId)}` : '/customer/jobs';
    case 'CONVERSATION':
      return entityId ? `/messages/${encodeURIComponent(entityId)}` : '/messages';
    case 'SUPPORT_CASE':
      return '/support';
    case 'VERIFICATION':
      return '/customer/onboarding/verification';
    default:
      return '/notifications';
  }
}

/**
 * Customer Home Dashboard (`/customer`) matching Figma Page 3 (`2130:466`).
 * Drives onboarding readiness exclusively from `GET /api/v1/customers/me/onboarding`.
 */
export function CustomerHomePage() {
  const { language } = useLanguage();
  const { httpClient, session } = useAuthSession();
  const { setUnreadNotificationCount, setParticipantDisplayName } = useParticipantShell();
  const service = useMemo(() => createCustomerDashboardService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const [onboarding, setOnboarding] = useState<CustomerOnboardingStatusResponse | null>(null);
  const [profile, setProfile] = useState<CustomerProfileResponse | null>(null);
  const [requests, setRequests] = useState<CustomerServiceRequestResponse[]>([]);
  const [bookings, setBookings] = useState<CustomerBookingResponse[]>([]);
  const [allCategories, setAllCategories] = useState<CategoryResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [notifications, setNotifications] = useState<NotificationResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const loadDashboard = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setError(null);
      try {
        const [
          onboardingRes,
          profileRes,
          requestsPage,
          bookingsPage,
          categoriesRes,
          notificationsPage,
        ] = await Promise.all([
          service.getOnboarding(signal),
          service.getProfileOrNull(signal),
          service.getRecentRequests(signal),
          service.getRecentBookings(signal),
          service.getCategories(signal),
          service.getRecentNotifications(signal),
        ]);

        if (signal?.aborted) return;

        const activeCats = categoriesRes.filter((c) => c.active);
        setOnboarding(onboardingRes);
        setProfile(profileRes);
        setRequests(requestsPage.items);
        setBookings(bookingsPage.items);
        setAllCategories(activeCats);
        setCategories(activeCats.slice(0, 6));
        setNotifications(notificationsPage.items);

        const unread = notificationsPage.items.filter((item) => item.readAt === null).length;
        setUnreadNotificationCount(unread);
        setParticipantDisplayName(
          profileRes?.fullName ?? getEmailPrefix(session.user?.email),
        );
        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setError(err);
        setIsLoading(false);
      }
    },
    [service, session.user?.email, setParticipantDisplayName, setUnreadNotificationCount],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  const greetingName =
    profile?.fullName?.trim() || getEmailPrefix(session.user?.email);

  const needsSetup = onboarding ? !onboarding.setupComplete : false;
  const needsVerification = onboarding
    ? onboarding.setupComplete &&
      (!onboarding.marketplaceEligible || onboarding.verificationStatus !== 'APPROVED')
    : false;

  const activeJobsCount = bookings.length + requests.length;
  const hasJobsOrBookings = activeJobsCount > 0;

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        {isLoading ? (
          <div
            className={styles.skeletonWrapper}
            role="status"
            aria-label="Loading customer dashboard"
          >
            <div className={styles.skeletonHero}>
              <Skeleton width="160px" height="28px" radius="full" />
              <Skeleton width="340px" height="38px" radius="md" />
              <Skeleton width="280px" height="22px" radius="sm" />
            </div>
            <div className={styles.actionsGrid}>
              <Skeleton width="100%" height="184px" radius="lg" />
              <Skeleton width="100%" height="184px" radius="lg" />
            </div>
            <div className={styles.jobsGrid}>
              <Skeleton width="100%" height="210px" radius="lg" />
              <Skeleton width="100%" height="210px" radius="lg" />
              <Skeleton width="100%" height="210px" radius="lg" />
            </div>
          </div>
        ) : error ? (
          <ProblemAlert
            error={error}
            fallbackTitle={
              isAm ? 'የደንበኛ ዳሽቦርድን መጫን አልተቻለም' : 'Unable to load customer dashboard'
            }
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadDashboard()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : (
          <>
            {/* Welcome Section (Figma Page 3) */}
            <section className={styles.welcomeSection} aria-labelledby="customer-welcome-heading">
              <div className={styles.welcomeTopRow}>
                <div>
                  <h1 id="customer-welcome-heading" className={styles.welcomeTitle}>
                    {isAm ? `ሰላም፣ ${greetingName}` : `Welcome, ${greetingName}`}
                  </h1>
                  <p className={styles.welcomePrompt}>
                    {isAm ? 'ዛሬ ምን አገልግሎት ያስፈልግዎታል?' : 'What service do you need today?'}
                  </p>
                </div>

                <div className={styles.districtPillRow}>
                  {profile?.serviceAreaName ? (
                    <span className={styles.districtPill}>
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M8 1.5C5.24 1.5 3 3.74 3 6.5C3 10.15 8 14.5 8 14.5C8 14.5 13 10.15 13 6.5C13 3.74 10.76 1.5 8 1.5Z"
                          stroke="currentColor"
                          strokeWidth="1.4"
                        />
                        <circle cx="8" cy="6.5" r="1.75" fill="currentColor" />
                      </svg>
                      <span>{isAm ? 'አዲስ አበባ፣' : 'Addis Ababa,'}</span>
                      <span className={styles.districtName}>{profile.serviceAreaName}</span>
                      <span className={styles.districtDot} aria-hidden="true" />
                    </span>
                  ) : (
                    <Link to="/customer/onboarding/profile" className={styles.districtSetupPill}>
                      {isAm ? 'ክፍለ ከተማ ይምረጡ →' : 'Set Addis Ababa district →'}
                    </Link>
                  )}
                </div>
              </div>
            </section>

            {/* Onboarding & Marketplace Eligibility Readiness Banner */}
            {(needsSetup || needsVerification) && onboarding ? (
              <section
                aria-label="Account readiness"
                className={`${styles.readinessBanner} ${
                  needsSetup ? styles.readinessWarning : styles.readinessInfo
                }`.trim()}
              >
                <div className={styles.readinessBody}>
                  <div className={styles.readinessBadges}>
                    <Badge tone={onboarding.setupComplete ? 'success' : 'warning'}>
                      {onboarding.setupComplete
                        ? isAm
                          ? 'መገለጫ ተጠናቋል'
                          : 'Setup Complete'
                        : isAm
                          ? 'ዝግጅት በሂደት ላይ'
                          : 'Setup Incomplete'}
                    </Badge>
                    <Badge
                      tone={
                        onboarding.verificationStatus === 'REJECTED' ? 'danger' : 'info'
                      }
                    >
                      {onboarding.verificationStatus === 'REJECTED'
                        ? isAm
                          ? 'ማረጋገጫ ተመልሷል'
                          : 'Verification Rejected'
                        : isAm
                          ? 'ማረጋገጫ በመጠባበቅ ላይ'
                          : 'Marketplace Eligibility: Pending'}
                    </Badge>
                  </div>

                  {needsSetup ? (
                    <>
                      <h2 className={styles.readinessTitle}>
                        {isAm
                          ? 'የመገለጫ ዝግጅትዎን ያጠናቅቁ'
                          : 'Complete your profile setup'}
                      </h2>
                      <p className={styles.readinessDesc}>
                        {isAm
                          ? 'ክፍለ ከተማዎን፣ ሙሉ ስምዎን እና የመገናኛ ማረጋገጫዎን ያጠናቅቁ። የመገለጫ ዝግጅት ከገበያ ሰነድ ማረጋገጫ የተለየ ነው።'
                          : 'Finish your full name, Addis Ababa district, and contact verification before requesting marketplace services. Contact verification is separate from document review.'}
                      </p>
                      <ul className={styles.checklist}>
                        <li className={styles.checkItem}>
                          <span>{onboarding.requirements.fullNameProvided ? '✓' : '○'}</span>
                          <span>{isAm ? 'ሙሉ ስም' : 'Full name provided'}</span>
                        </li>
                        <li className={styles.checkItem}>
                          <span>{onboarding.requirements.serviceAreaSelected ? '✓' : '○'}</span>
                          <span>{isAm ? 'ክፍለ ከተማ ተመርጧል' : 'District selected'}</span>
                        </li>
                        <li className={styles.checkItem}>
                          <span>
                            {onboarding.requirements.requiredContactVerified ? '✓' : '○'}
                          </span>
                          <span>
                            {isAm
                              ? 'ኢሜይል ወይም ስልክ ተረጋግጧል'
                              : 'Email or phone verified'}
                          </span>
                        </li>
                      </ul>
                    </>
                  ) : (
                    <>
                      <h2 className={styles.readinessTitle}>
                        {onboarding.verificationStatus === 'REJECTED'
                          ? isAm
                            ? 'የማንነት ማረጋገጫ ሰነድዎ ተመልሷል'
                            : 'Marketplace verification needs resubmission'
                          : isAm
                            ? 'የገበያ ማረጋገጫ በመጠባበቅ ላይ ነው'
                            : 'Marketplace verification pending'}
                      </h2>
                      <p className={styles.readinessDesc}>
                        {isAm
                          ? 'የመገለጫ ዝግጅትዎ እና የመገናኛ ማረጋገጫዎ ተጠናቋል፤ ሆኖም ለገበያ ብቁነት የተለየ የመድረክ ሰነድ ግምገማ ያስፈልጋል።'
                          : 'Your profile setup is complete, but marketplace eligibility requires separate platform review of submitted verification documents (distinct from email or phone verification).'}
                      </p>
                    </>
                  )}
                </div>

                <div className={styles.readinessAction}>
                  {needsSetup ? (
                    <Link
                      to="/customer/onboarding/profile"
                      className={getButtonClassName({ variant: 'primary', size: 'md' })}
                    >
                      {isAm ? 'መገለጫ ያጠናቅቁ' : 'Complete Profile'}
                    </Link>
                  ) : (
                    <Link
                      to="/customer/onboarding/verification"
                      className={getButtonClassName({ variant: 'primary', size: 'md' })}
                    >
                      {onboarding.verificationStatus === 'REJECTED'
                        ? isAm
                          ? 'ሰነድ ዳግም ላክ'
                          : 'Resubmit Verification'
                        : isAm
                          ? 'ማረጋገጫን ይመልከቱ'
                          : 'Review Verification'}
                    </Link>
                  )}
                </div>
              </section>
            ) : null}

            {/* Primary Actions (2-Col Equal Cards matching Figma Page 3) */}
            <section className={styles.actionsSection} aria-label="Primary actions">
              <div className={styles.actionsGrid}>
                <article className={styles.primaryActionCard}>
                  <span className={styles.actionIconBox}>
                    <img src="/assets/icons/find-provider.svg" alt="" width={26} height={26} />
                  </span>
                  <div className={styles.actionContent}>
                    <h2 className={styles.actionTitle}>
                      {isAm ? 'ባለሙያ ይፈልጉ' : 'Find a Provider'}
                    </h2>
                    <p className={styles.actionDesc}>
                      {isAm
                        ? 'የባለሙያዎችን መገለጫ፣ የመድረክ ማረጋገጫ እና ግምገማዎችን በማወዳደር ትክክለኛውን ባለሙያ በቀጥታ ይጋብዙ።'
                        : 'Browse skilled professionals, review platform verification status, and invite the right provider directly to your job.'}
                    </p>
                  </div>
                  <div className={styles.actionCtaRow}>
                    <Link
                      to="/providers"
                      className={getButtonClassName({ variant: 'primary', size: 'md' })}
                    >
                      <span>{isAm ? 'ባለሙያ ይፈልጉ' : 'Find a Provider'}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </article>

                <article className={styles.primaryActionCard}>
                  <span className={styles.actionIconBox}>
                    <img src="/assets/icons/post-job.svg" alt="" width={26} height={26} />
                  </span>
                  <div className={styles.actionContent}>
                    <h2 className={styles.actionTitle}>
                      {isAm ? 'ስራ ይለጥፉ' : 'Post a Job'}
                    </h2>
                    <p className={styles.actionDesc}>
                      {isAm
                        ? 'የሚፈልጉትን ስራ በደቂቃዎች ውስጥ ይግለጹ እና ፍላጎት ካላቸው ባለሙያዎች ግልጽ የETB የዋጋ ሀሳቦችን ይቀበሉ።'
                        : 'Describe what you need done in minutes and receive transparent ETB proposals from eligible local professionals.'}
                    </p>
                  </div>
                  <div className={styles.actionCtaRow}>
                    <Link
                      to="/customer/requests/new"
                      className={getButtonClassName({ variant: 'primary', size: 'md' })}
                    >
                      <span>{isAm ? 'ስራ ይለጥፉ' : 'Post a Job'}</span>
                      <span aria-hidden="true">+</span>
                    </Link>
                  </div>
                </article>
              </div>
            </section>

            {/* Current Jobs & Bookings Summary (3-Col Cards matching Figma Page 3) */}
            <section className={styles.sectionBlock} aria-labelledby="jobs-summary-heading">
              <div className={styles.sectionHeaderRow}>
                <div className={styles.sectionTitleGroup}>
                  <h2 id="jobs-summary-heading" className={styles.sectionTitle}>
                    {isAm ? 'ወቅታዊ ስራዎች' : 'Current Jobs'}
                  </h2>
                  <span className={styles.activeCountLabel}>
                    ({activeJobsCount} {isAm ? 'ንቁ' : 'Active'})
                  </span>
                </div>
                <Link to="/customer/jobs" className={styles.sectionLink}>
                  <span>{isAm ? 'ሁሉንም ስራዎች ይመልከቱ' : 'View All Jobs'}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>

              {!hasJobsOrBookings ? (
                <Card padding="lg">
                  <EmptyState
                    title={
                      isAm ? 'ምንም ንቁ ስራዎች ወይም ቀጠሮዎች የሉም' : 'No active jobs or bookings yet'
                    }
                    description={
                      isAm
                        ? 'ባለሙያ በቀጥታ ለመጋበዝ ወይም ስራ ለመለጠፍ ከላይ ካሉት አማራጮች አንዱን ይጀምሩ።'
                        : 'Browse skilled professionals to send a direct invitation or post a new job request.'
                    }
                    action={
                      <div className={styles.emptyActions}>
                        <Link
                          to="/providers"
                          className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                        >
                          {isAm ? 'ባለሙያዎችን ያስሱ' : 'Browse Directory'}
                        </Link>
                        <Link
                          to="/customer/requests/new"
                          className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                        >
                          {isAm ? 'አዲስ ስራ ይጀምሩ' : 'Start New Job'}
                        </Link>
                      </div>
                    }
                  />
                </Card>
              ) : (
                <div className={styles.jobsGrid}>
                  {bookings.slice(0, 3).map((booking) => (
                    <article key={`booking-${booking.id}`} className={styles.jobCard}>
                      <div className={styles.jobCardTop}>
                        <span className={styles.categoryChip}>{isAm ? 'ቀጠሮ' : 'Booking'}</span>
                        <Badge tone={getStatusTone(booking.status)}>• {booking.status}</Badge>
                      </div>

                      <h3 className={styles.jobDescription}>{booking.description}</h3>

                      <p className={styles.jobLocationRow}>
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 16 16"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M8 1.5C5.24 1.5 3 3.74 3 6.5C3 10.15 8 14.5 8 14.5C8 14.5 13 10.15 13 6.5C13 3.74 10.76 1.5 8 1.5Z"
                            stroke="currentColor"
                            strokeWidth="1.4"
                          />
                        </svg>
                        <span>{booking.generalArea}</span>
                        <span>, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}</span>
                      </p>

                      <div className={styles.jobDetailWell}>
                        <div className={styles.wellTopRow}>
                          <span className={styles.wellLabel}>
                            {isAm ? 'የተስማሙበት ዋጋ' : 'Agreed Proposal'}
                          </span>
                          <span className={styles.priceTag}>
                            {formatEtb(booking.agreedPrice, booking.currency)}
                          </span>
                        </div>
                        <p className={styles.jobTime}>
                          {formatDateDisplay(booking.scheduledStart, isAm)}
                        </p>
                      </div>

                      <div className={styles.jobFooter}>
                        <Link
                          to={`/customer/bookings/${encodeURIComponent(booking.id)}`}
                          className={styles.cardActionLink}
                        >
                          <span>{isAm ? 'ዝርዝር ይመልከቱ' : 'View Details'}</span>
                          <span aria-hidden="true">→</span>
                        </Link>
                      </div>
                    </article>
                  ))}

                  {requests.slice(0, 6 - Math.min(3, bookings.length)).map((req) => {
                    const budget = formatBudgetSummary(req);
                    const categoryPill = resolveCategoryLabel(
                      req.categoryId,
                      allCategories,
                      language,
                      req.type === 'DIRECT_INVITATION'
                        ? isAm
                          ? 'ቀጥታ ግብዣ'
                          : 'Direct Invitation'
                        : isAm
                          ? 'የስራ ማስታወቂያ'
                          : 'Job Posting',
                    );
                    return (
                      <article key={`request-${req.id}`} className={styles.jobCard}>
                        <div className={styles.jobCardTop}>
                          <span className={styles.categoryChip}>{categoryPill}</span>
                          <Badge tone={getStatusTone(req.status)}>• {req.status}</Badge>
                        </div>

                        <h3 className={styles.jobDescription}>{req.description}</h3>

                        <p className={styles.jobLocationRow}>
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 16 16"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              d="M8 1.5C5.24 1.5 3 3.74 3 6.5C3 10.15 8 14.5 8 14.5C8 14.5 13 10.15 13 6.5C13 3.74 10.76 1.5 8 1.5Z"
                              stroke="currentColor"
                              strokeWidth="1.4"
                            />
                          </svg>
                          <span>{req.generalArea}</span>
                          <span>, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}</span>
                        </p>

                        <div className={styles.jobDetailWell}>
                          <div className={styles.wellTopRow}>
                            <span className={styles.wellLabel}>
                              {req.type === 'DIRECT_INVITATION'
                                ? isAm
                                  ? 'ቀጥታ ግብዣ'
                                  : 'Direct Invitation'
                                : isAm
                                  ? 'የበጀት ግምት'
                                  : 'Estimated Budget'}
                            </span>
                            {budget ? <span className={styles.priceTag}>{budget}</span> : null}
                          </div>
                          <p className={styles.jobTime}>
                            {isAm ? 'የተመረጠ ቀን: ' : 'Preferred: '}
                            {req.preferredDate}
                          </p>
                        </div>

                        <div className={styles.jobFooter}>
                          <Link
                            to={`/customer/requests/${encodeURIComponent(req.id)}`}
                            className={styles.cardActionLink}
                          >
                            <span>
                              {req.type === 'JOB_POSTING'
                                ? isAm
                                  ? 'ሀሳቦችን ይመልከቱ'
                                  : 'View Proposals'
                                : isAm
                                  ? 'ዝርዝር ይመልከቱ'
                                  : 'View Details'}
                            </span>
                            <span aria-hidden="true">→</span>
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Browse Services (3x2 Grid matching Figma Page 3) */}
            <section className={styles.sectionBlock} aria-labelledby="customer-categories-heading">
              <div className={styles.sectionHeaderRow}>
                <div>
                  <h2 id="customer-categories-heading" className={styles.sectionTitle}>
                    {isAm ? 'አገልግሎቶችን ያስሱ' : 'Browse Services'}
                  </h2>
                  <p className={styles.sectionSubtitle}>
                    {isAm
                      ? 'ለሚፈልጉት አገልግሎት ባለሙያዎችን ያግኙ።'
                      : 'Find professionals for the service you need.'}
                  </p>
                </div>
                <Link to="/providers" className={styles.sectionLink}>
                  <span>{isAm ? 'ሁሉንም አገልግሎቶች ይመልከቱ' : 'View All Services'}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>

              {categories.length === 0 ? (
                <Card padding="md">
                  <EmptyState
                    title={isAm ? 'ንቁ ዘርፎች አልተገኙም' : 'No active categories available'}
                    description={
                      isAm
                        ? 'የባለሙያዎችን ዝርዝር በቀጥታ ይመልከቱ።'
                        : 'Browse the full provider directory directly.'
                    }
                  />
                </Card>
              ) : (
                <div className={styles.categoriesGrid}>
                  {categories.map((category) => (
                    <Link
                      key={category.id}
                      to={`/providers?categoryId=${encodeURIComponent(category.id)}`}
                      className={styles.categoryCard}
                    >
                      <span className={styles.categoryIconBox}>
                        <img
                          src={getCategoryIconPath(category.name.en)}
                          alt=""
                          width={22}
                          height={22}
                        />
                      </span>
                      <div className={styles.categoryBody}>
                        <span className={styles.categoryName}>
                          {getLocalizedCategoryName(category, language)}
                        </span>
                      </div>
                      <span className={styles.categoryChevron} aria-hidden="true">
                        ›
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Activity (Figma Page 3) */}
            <section className={styles.sectionBlock} aria-labelledby="recent-activity-heading">
              <div className={styles.sectionHeaderRow}>
                <h2 id="recent-activity-heading" className={styles.sectionTitle}>
                  {isAm ? 'የቅርብ ጊዜ እንቅስቃሴዎች' : 'Recent Activity'}
                </h2>
                <Link to="/notifications" className={styles.sectionLink}>
                  <span>{isAm ? 'ሁሉንም ማሳወቂያዎች ይመልከቱ' : 'View All Notifications'}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>

              <div className={styles.activityListCard}>
                {notifications.length === 0 ? (
                  <div className={styles.emptyActivityWrap}>
                    <EmptyState
                      title={isAm ? 'ምንም የቅርብ ጊዜ ማሳወቂያ የለም' : 'No recent notifications'}
                      description={
                        isAm
                          ? 'የቀጠሮ፣ የዋጋ ሀሳብ እና የመልዕክት ማሳወቂያዎች እዚህ ይታያሉ።'
                          : 'Updates about proposals, bookings, and messages will appear here.'
                      }
                    />
                  </div>
                ) : (
                  <ul className={styles.notificationList}>
                    {notifications.map((item) => (
                      <li key={item.id} className={styles.notificationItem}>
                        <Link
                          to={resolveNotificationTarget(item)}
                          className={styles.notificationLink}
                        >
                          <span
                            className={`${styles.activityCircle} ${
                              item.readAt === null
                                ? styles.activityCircleUnread
                                : styles.activityCircleRead
                            }`.trim()}
                            aria-hidden="true"
                          >
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                              <path
                                d="M8 2.2V3.2M12.5 7.5C12.5 5.01 10.49 3 8 3C5.51 3 3.5 5.01 3.5 7.5C3.5 10.8 2.2 12 2.2 12H13.8C13.8 12 12.5 10.8 12.5 7.5Z"
                                stroke="currentColor"
                                strokeWidth="1.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </span>
                          <div className={styles.notificationMain}>
                            <div className={styles.notificationTitleRow}>
                              {item.readAt === null ? (
                                <span
                                  className={styles.unreadDot}
                                  aria-label={isAm ? 'ያልተነበበ' : 'Unread'}
                                />
                              ) : null}
                              <span className={styles.notificationTitle}>{item.title}</span>
                              <span className={styles.notificationMessage}>{item.message}</span>
                            </div>
                            <span className={styles.notificationTime}>
                              {formatDateDisplay(item.createdAt, isAm)}
                            </span>
                          </div>
                          <span className={styles.activityArrow} aria-hidden="true">
                            →
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
