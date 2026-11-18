import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatEtb } from '@/api/money';
import type {
  PageResponse,
  ProviderAvailabilityResponse,
  ProviderBookingResponse,
  ProviderInvitationResponse,
  ProviderOnboardingStatusResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProblemAlert,
  Skeleton,
  getButtonClassName,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { DAY_LABELS } from '@/features/onboarding/providerOnboardingUtils';
import { ProviderReadinessBanner } from './components/ProviderReadinessBanner';
import {
  formatLocalTimeShort,
  formatProviderBudget,
  formatProviderDateOnly,
  formatProviderDateTime,
  getEmailPrefix,
  getProviderStatusTone,
} from './providerFormatters';
import { createProviderWorkspaceService } from './providerWorkspaceService';
import styles from './ProviderWorkspace.module.css';

type HomeWorkflowTab = 'active' | 'invitations' | 'history';

const ACTIVE_BOOKING_STATUSES = new Set(['CONFIRMED', 'IN_PROGRESS', 'COMPLETION_PENDING']);
const HISTORY_BOOKING_STATUSES = new Set(['COMPLETED', 'CANCELLED', 'UNDER_REVIEW']);
const OPEN_INVITATION_STATUSES = new Set(['PENDING', 'ACCEPTED']);

/**
 * Provider Home Dashboard (`/provider`) matching Figma Page 10 (`2130:3833`)
 * and `docs/screens/provider/provider-home.md`.
 */
export function ProviderHomePage() {
  const { language } = useLanguage();
  const { httpClient, session } = useAuthSession();
  const service = useMemo(() => createProviderWorkspaceService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const [onboarding, setOnboarding] = useState<ProviderOnboardingStatusResponse | null>(null);
  const [bookings, setBookings] = useState<ProviderBookingResponse[]>([]);
  const [bookingsPageMeta, setBookingsPageMeta] =
    useState<PageResponse<ProviderBookingResponse> | null>(null);
  const [invitations, setInvitations] = useState<ProviderInvitationResponse[]>([]);
  const [invitationsPageMeta, setInvitationsPageMeta] =
    useState<PageResponse<ProviderInvitationResponse> | null>(null);
  const [availability, setAvailability] = useState<ProviderAvailabilityResponse | null>(null);

  const [activeTab, setActiveTab] = useState<HomeWorkflowTab>('active');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [paginationError, setPaginationError] = useState<unknown>(null);
  const [isLoadingMoreBookings, setIsLoadingMoreBookings] = useState(false);
  const [isLoadingMoreInvitations, setIsLoadingMoreInvitations] = useState(false);

  const loadDashboard = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      setPaginationError(null);
      try {
        const [onboardingRes, bookingsRes, invitationsRes, availabilityRes] = await Promise.all([
          service.getOnboarding(signal),
          service.listBookings({ page: 0, size: 20 }, signal),
          service.listInvitations({ page: 0, size: 20 }, signal),
          service.getAvailability(signal),
        ]);
        if (signal?.aborted) return;

        setOnboarding(onboardingRes);
        setBookings(bookingsRes.items);
        setBookingsPageMeta(bookingsRes);
        setInvitations(invitationsRes.items);
        setInvitationsPageMeta(invitationsRes);
        setAvailability(availabilityRes);
        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err);
        setIsLoading(false);
      }
    },
    [service],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  const handleLoadMoreBookings = async () => {
    if (!bookingsPageMeta?.hasNext || isLoadingMoreBookings) return;
    setPaginationError(null);
    setIsLoadingMoreBookings(true);
    try {
      const nextPage = bookingsPageMeta.page + 1;
      const res = await service.listBookings({ page: nextPage, size: bookingsPageMeta.size });
      setBookings((prev) => [...prev, ...res.items]);
      setBookingsPageMeta(res);
    } catch (err) {
      setPaginationError(err);
    } finally {
      setIsLoadingMoreBookings(false);
    }
  };

  const handleLoadMoreInvitations = async () => {
    if (!invitationsPageMeta?.hasNext || isLoadingMoreInvitations) return;
    setPaginationError(null);
    setIsLoadingMoreInvitations(true);
    try {
      const nextPage = invitationsPageMeta.page + 1;
      const res = await service.listInvitations({
        page: nextPage,
        size: invitationsPageMeta.size,
      });
      setInvitations((prev) => [...prev, ...res.items]);
      setInvitationsPageMeta(res);
    } catch (err) {
      setPaginationError(err);
    } finally {
      setIsLoadingMoreInvitations(false);
    }
  };

  const activeBookings = useMemo(
    () => bookings.filter((b) => ACTIVE_BOOKING_STATUSES.has(b.status)),
    [bookings],
  );
  const historyBookings = useMemo(
    () => bookings.filter((b) => HISTORY_BOOKING_STATUSES.has(b.status)),
    [bookings],
  );
  const openInvitations = useMemo(
    () => invitations.filter((inv) => OPEN_INVITATION_STATUSES.has(inv.invitationStatus)),
    [invitations],
  );

  const greetingName = getEmailPrefix(session.user?.email);

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        {isLoading ? (
          <div
            className={styles.skeletonStack}
            role="status"
            aria-label="Loading provider dashboard"
          >
            <Skeleton width="320px" height="40px" radius="md" />
            <Skeleton width="240px" height="24px" radius="sm" />
            <div className={styles.cardsGrid2}>
              <Skeleton width="100%" height="230px" radius="lg" />
              <Skeleton width="100%" height="230px" radius="lg" />
            </div>
            <Skeleton width="100%" height="150px" radius="lg" />
          </div>
        ) : loadError ? (
          <ProblemAlert
            error={loadError}
            fallbackTitle={
              isAm ? 'የባለሙያ ዳሽቦርድን መጫን አልተቻለም' : 'Unable to load provider dashboard'
            }
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadDashboard()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : (
          <>
            {/* Welcome Header */}
            <header className={styles.headerRow}>
              <div className={styles.headerMain}>
                <h1 className={styles.pageTitle}>
                  {isAm ? `እንኳን ደህና ተመለሱ፣ ${greetingName}` : `Welcome Back, ${greetingName}`}
                </h1>
                <div className={styles.locationPill}>
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M8 1.5C5.24 1.5 3 3.74 3 6.5C3 10.15 8 14.5 8 14.5C8 14.5 13 10.15 13 6.5C13 3.74 10.76 1.5 8 1.5Z"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <circle cx="8" cy="6.5" r="1.6" fill="currentColor" />
                  </svg>
                  <span>{isAm ? 'አዲስ አበባ' : 'Addis Ababa'}</span>
                  <span className={styles.statusDot} aria-hidden="true" />
                </div>
                <p className={styles.pageSubtitle}>
                  {isAm
                    ? 'የተረጋገጡ ቀጠሮዎችን ያስተዳድሩ፣ የዋጋ ሀሳቦችን ያቅርቡ፣ እና ቀጥታ የደንበኛ ጥያቄዎችን ይመልከቱ።'
                    : 'Manage your confirmed jobs, submit proposals, and review direct customer requests.'}
                </p>
              </div>

              <div className={styles.headerActions}>
                <Link
                  to="/provider/jobs"
                  className={getButtonClassName({ variant: 'primary', size: 'md' })}
                >
                  {isAm ? 'ክፍት ስራዎችን ያግኙ' : 'Find Open Jobs'}
                </Link>
                <Link
                  to="/provider/proposals"
                  className={getButtonClassName({ variant: 'secondary', size: 'md' })}
                >
                  {isAm ? 'ግብዣዎች እና ሀሳቦች' : 'Proposals & Invitations'}
                </Link>
              </div>
            </header>

            {onboarding ? <ProviderReadinessBanner onboarding={onboarding} isAm={isAm} /> : null}

            {/* Workflow Tabs */}
            <div className={styles.tabsBar}>
              <div
                className={styles.tabList}
                role="tablist"
                aria-label={isAm ? 'የባለሙያ ስራ ክፍሎች' : 'Provider workflow tabs'}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'active'}
                  className={`${styles.tabButton} ${
                    activeTab === 'active' ? styles.tabButtonActive : ''
                  }`.trim()}
                  onClick={() => setActiveTab('active')}
                >
                  <span>{isAm ? 'ንቁ ቀጠሮዎች' : 'Active Bookings'}</span>
                  <span className={styles.tabCount}>{activeBookings.length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'invitations'}
                  className={`${styles.tabButton} ${
                    activeTab === 'invitations' ? styles.tabButtonActive : ''
                  }`.trim()}
                  onClick={() => setActiveTab('invitations')}
                >
                  <span>{isAm ? 'ቀጥታ ግብዣዎች' : 'Direct Invitations'}</span>
                  <span className={styles.tabCount}>{openInvitations.length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'history'}
                  className={`${styles.tabButton} ${
                    activeTab === 'history' ? styles.tabButtonActive : ''
                  }`.trim()}
                  onClick={() => setActiveTab('history')}
                >
                  <span>{isAm ? 'ታሪክ' : 'History'}</span>
                  <span className={styles.tabCount}>{historyBookings.length}</span>
                </button>
              </div>

              <Link to="/provider/jobs" className={styles.sectionLink}>
                <span>{isAm ? 'ሁሉንም ስራዎች ይመልከቱ' : 'View All Jobs'}</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>

            {paginationError ? <ProblemAlert error={paginationError} /> : null}

            {/* Active Bookings Tab Panel */}
            {activeTab === 'active' ? (
              <section aria-label={isAm ? 'ንቁ ቀጠሮዎች' : 'Active Bookings'}>
                {activeBookings.length === 0 ? (
                  <Card padding="lg">
                    <EmptyState
                      title={isAm ? 'ምንም ንቁ ቀጠሮዎች የሉም' : 'No active bookings yet'}
                      description={
                        isAm
                          ? 'አዲስ ቀጠሮ ለማግኘት ክፍት የስራ ማስታወቂያዎችን ይመልከቱ ወይም ቀጥታ ግብዣዎችን ይመልሱ።'
                          : 'Browse open jobs or respond to direct invitations to earn confirmed bookings.'
                      }
                      action={
                        <Link
                          to="/provider/jobs"
                          className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                        >
                          {isAm ? 'ስራዎችን ያግኙ' : 'Find Open Jobs'}
                        </Link>
                      }
                    />
                  </Card>
                ) : (
                  <div className={styles.cardsGrid2}>
                    {activeBookings.map((booking) => (
                      <article key={booking.id} className={styles.jobCard}>
                        <div className={styles.formStack}>
                          <div className={styles.cardTopRow}>
                            <span className={styles.categoryChip}>
                              {isAm ? 'ቀጠሮ' : 'Confirmed Booking'}
                            </span>
                            <Badge tone={getProviderStatusTone(booking.status)}>
                              {booking.status}
                            </Badge>
                          </div>

                          <div>
                            <h2 className={styles.cardTitle}>{booking.description}</h2>
                            <p className={styles.metaRow}>
                              <span className={styles.metaItem}>
                                {booking.generalArea}, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}
                              </span>
                            </p>
                          </div>

                          <div className={styles.wellsGrid2}>
                            <div className={styles.infoWell}>
                              <span className={styles.wellLabel}>
                                {isAm ? 'የተያዘ ጊዜ' : 'Scheduled Window'}
                              </span>
                              <span className={styles.wellValue}>
                                {formatProviderDateTime(booking.scheduledStart, isAm)}
                              </span>
                            </div>
                            <div className={styles.infoWell}>
                              <span className={styles.wellLabel}>
                                {isAm ? 'የተስማሙበት ዋጋ' : 'Agreed Compensation'}
                              </span>
                              <span className={styles.wellPrice}>
                                {formatEtb(booking.agreedPrice, booking.currency)}
                              </span>
                              <span className={styles.wellHint}>
                                {isAm ? 'የተረጋገጠ የሀሳብ ዋጋ' : 'Confirmed proposal rate'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className={styles.cardFooter}>
                          <span className={styles.fieldHint}>
                            {isAm ? 'ተረጋግጧል: ' : 'Confirmed: '}
                            {formatProviderDateTime(booking.confirmedAt, isAm)}
                          </span>
                          <Link
                            to={`/provider/bookings/${encodeURIComponent(booking.id)}`}
                            className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                          >
                            {isAm ? 'ቀጠሮ ይመልከቱ' : 'View Booking'}
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {bookingsPageMeta?.hasNext ? (
                  <div className={styles.paginationBar} style={{ marginTop: 'var(--space-4)' }}>
                    <span className={styles.paginationMeta}>
                      {isAm
                        ? `${bookings.length} ከ ${bookingsPageMeta.totalItems} ቀጠሮዎች`
                        : `Showing ${bookings.length} of ${bookingsPageMeta.totalItems} bookings`}
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      isLoading={isLoadingMoreBookings}
                      onClick={() => void handleLoadMoreBookings()}
                    >
                      {isAm ? 'ተጨማሪ ቀጠሮዎችን ጫን' : 'Load More Bookings'}
                    </Button>
                  </div>
                ) : null}
              </section>
            ) : null}

            {/* Direct Invitations Tab Panel */}
            {activeTab === 'invitations' ? (
              <section aria-label={isAm ? 'ቀጥታ ግብዣዎች' : 'Direct Invitations'}>
                {openInvitations.length === 0 ? (
                  <Card padding="lg">
                    <EmptyState
                      title={isAm ? 'ምንም ክፍት ቀጥታ ግብዣ የለም' : 'No open direct invitations'}
                      description={
                        isAm
                          ? 'ደንበኞች ከባለሙያ ማውጫው በቀጥታ ሲጋብዙዎት እዚህ ይታያሉ።'
                          : 'Direct requests from Addis Ababa customers will appear here.'
                      }
                      action={
                        <Link
                          to="/provider/proposals"
                          className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                        >
                          {isAm ? 'ሁሉንም ግብዣዎች ይመልከቱ' : 'Open Proposals & Invitations'}
                        </Link>
                      }
                    />
                  </Card>
                ) : (
                  <div className={styles.cardsGrid2}>
                    {openInvitations.map((inv) => (
                      <article key={inv.invitationId} className={styles.jobCard}>
                        <div className={styles.formStack}>
                          <div className={styles.cardTopRow}>
                            <span className={styles.categoryChip}>
                              {isAm ? 'ቀጥታ ግብዣ' : 'Direct Invitation'}
                            </span>
                            <Badge tone={getProviderStatusTone(inv.invitationStatus)}>
                              {inv.invitationStatus}
                            </Badge>
                          </div>

                          <div>
                            <h2 className={styles.cardTitle}>{inv.description}</h2>
                            <p className={styles.metaRow}>
                              <span>
                                {inv.generalArea}, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}
                              </span>
                            </p>
                          </div>

                          <div className={styles.wellsGrid2}>
                            <div className={styles.infoWell}>
                              <span className={styles.wellLabel}>
                                {isAm ? 'የተመረጠ ቀን' : 'Preferred Date'}
                              </span>
                              <span className={styles.wellValue}>
                                {formatProviderDateOnly(inv.preferredDate, isAm)}
                              </span>
                            </div>
                            <div className={styles.infoWell}>
                              <span className={styles.wellLabel}>
                                {isAm ? 'የደንበኛ በጀት ግምት' : 'Estimated Budget'}
                              </span>
                              <span className={styles.wellPrice}>
                                {formatProviderBudget(inv.budgetMin, inv.budgetMax, isAm)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className={styles.cardFooter}>
                          <span className={styles.fieldHint}>
                            {inv.invitationStatus === 'ACCEPTED'
                              ? isAm
                                ? 'ፍላጎት ተቀብሏል — መደበኛ ሀሳብ ያቅርቡ'
                                : 'Interest accepted — submit proposal next'
                              : isAm
                                ? 'ምላሽ በመጠባበቅ ላይ'
                                : 'Awaiting your response'}
                          </span>
                          <Link
                            to={`/provider/invitations/${encodeURIComponent(inv.invitationId)}`}
                            className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                          >
                            {isAm ? 'ግብዣውን ይመልከቱ' : 'Review Invitation'}
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {invitationsPageMeta?.hasNext ? (
                  <div className={styles.paginationBar} style={{ marginTop: 'var(--space-4)' }}>
                    <span className={styles.paginationMeta}>
                      {isAm
                        ? `${invitations.length} ከ ${invitationsPageMeta.totalItems} ግብዣዎች`
                        : `Showing ${invitations.length} of ${invitationsPageMeta.totalItems} invitations`}
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      isLoading={isLoadingMoreInvitations}
                      onClick={() => void handleLoadMoreInvitations()}
                    >
                      {isAm ? 'ተጨማሪ ግብዣዎችን ጫን' : 'Load More Invitations'}
                    </Button>
                  </div>
                ) : null}
              </section>
            ) : null}

            {/* History Tab Panel — Permanently retains COMPLETED & CANCELLED rows */}
            {activeTab === 'history' ? (
              <section aria-label={isAm ? 'የቀጠሮ ታሪክ' : 'Booking History'}>
                {historyBookings.length === 0 ? (
                  <Card padding="lg">
                    <EmptyState
                      title={isAm ? 'ምንም የተጠናቀቀ ወይም የተሰረዘ ቀጠሮ የለም' : 'No completed or cancelled bookings yet'}
                      description={
                        isAm
                          ? 'የተጠናቀቁ እና የተሰረዙ ቀጠሮዎች በቋሚነት እዚህ ይቀመጣሉ።'
                          : 'Completed and cancelled bookings remain permanently recorded here.'
                      }
                    />
                  </Card>
                ) : (
                  <div className={styles.cardsGrid2}>
                    {historyBookings.map((booking) => (
                      <article key={booking.id} className={styles.jobCard}>
                        <div className={styles.formStack}>
                          <div className={styles.cardTopRow}>
                            <span className={styles.categoryChip}>
                              {isAm ? 'የቀጠሮ መዝገብ' : 'Booking Record'}
                            </span>
                            <Badge tone={getProviderStatusTone(booking.status)}>
                              {booking.status}
                            </Badge>
                          </div>

                          <div>
                            <h2 className={styles.cardTitle}>{booking.description}</h2>
                            <p className={styles.metaRow}>
                              <span>
                                {booking.generalArea}, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}
                              </span>
                            </p>
                          </div>

                          <div className={styles.wellsGrid2}>
                            <div className={styles.infoWell}>
                              <span className={styles.wellLabel}>
                                {isAm ? 'የተያዘ ጊዜ' : 'Scheduled Window'}
                              </span>
                              <span className={styles.wellValue}>
                                {formatProviderDateTime(booking.scheduledStart, isAm)}
                              </span>
                            </div>
                            <div className={styles.infoWell}>
                              <span className={styles.wellLabel}>
                                {isAm ? 'የተስማሙበት ዋጋ' : 'Agreed Compensation'}
                              </span>
                              <span className={styles.wellPrice}>
                                {formatEtb(booking.agreedPrice, booking.currency)}
                              </span>
                            </div>
                          </div>

                          {booking.cancellationReason ? (
                            <p className={styles.fieldHint}>
                              {isAm ? 'ምክንያት: ' : 'Reason: '}
                              {booking.cancellationReason}
                            </p>
                          ) : null}
                        </div>

                        <div className={styles.cardFooter}>
                          <span className={styles.fieldHint}>
                            {booking.completedAt
                              ? `${isAm ? 'ተጠናቋል: ' : 'Completed: '}${formatProviderDateTime(booking.completedAt, isAm)}`
                              : booking.cancelledAt
                                ? `${isAm ? 'ተሰርዟል: ' : 'Cancelled: '}${formatProviderDateTime(booking.cancelledAt, isAm)}`
                                : ''}
                          </span>
                          <Link
                            to={`/provider/bookings/${encodeURIComponent(booking.id)}`}
                            className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                          >
                            {isAm ? 'ዝርዝር ይመልከቱ' : 'View Booking'}
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            ) : null}

            {/* Bottom Weekly Availability Summary Card */}
            <Card padding="lg">
              <div className={styles.formStack}>
                <div className={styles.sectionHeaderRow}>
                  <div>
                    <div className={styles.titleRow}>
                      <h2 className={styles.sectionHeading}>
                        {isAm ? 'የእርስዎ የስራ ሰዓት' : 'Your Availability'}
                      </h2>
                      <Badge tone={availability?.available ? 'success' : 'neutral'}>
                        {availability?.available
                          ? isAm
                            ? 'ለስራ ዝግጁ'
                            : 'Available'
                          : isAm
                            ? 'ለጊዜው ዝግ'
                            : 'Unavailable'}
                      </Badge>
                    </div>
                    <p className={styles.sectionSubtext}>
                      {isAm
                        ? `${availability?.ranges.length ?? 0} ሳምንታዊ ክፍተቶች ተዋቅረዋል። ደንበኞች በፍለጋ ወቅት ይህን መርሐግብር ያያሉ።`
                        : `${availability?.ranges.length ?? 0} weekly slots configured. Customers see this Addis Ababa weekly template when sending direct invitations.`}
                    </p>
                  </div>

                  <div className={styles.cardActions}>
                    <Link
                      to="/provider/availability"
                      className={getButtonClassName({ variant: 'secondary', size: 'md' })}
                    >
                      {isAm ? 'የስራ ሰዓትን ያስተዳድሩ' : 'Manage Availability'}
                    </Link>
                    <Link
                      to="/provider/jobs"
                      className={getButtonClassName({ variant: 'primary', size: 'md' })}
                    >
                      {isAm ? 'ስራዎችን ያግኙ' : 'Find Open Jobs'}
                    </Link>
                  </div>
                </div>

                {availability && availability.ranges.length > 0 ? (
                  <div className={styles.availabilityStrip}>
                    {availability.ranges.slice(0, 6).map((slot) => {
                      const dayLabel = DAY_LABELS[slot.dayOfWeek];
                      return (
                        <div key={slot.id} className={styles.slotChip}>
                          <div>
                            <p className={styles.slotChipDay}>
                              {isAm ? dayLabel.fullAm : dayLabel.fullEn}
                            </p>
                            <p className={styles.slotChipTime}>
                              {formatLocalTimeShort(slot.startTime)} –{' '}
                              {formatLocalTimeShort(slot.endTime)}
                            </p>
                          </div>
                          <Badge tone="success">{isAm ? 'ክፍት' : 'Open'}</Badge>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className={styles.fieldHint}>
                    {isAm
                      ? 'ምንም ሳምንታዊ የስራ ሰዓት አልተመዘገበም። ለደንበኞች ለመታየት ሰዓትዎን ያዘጋጁ።'
                      : 'No weekly time slots configured yet. Set your operating hours so customers can schedule bookings.'}
                  </p>
                )}
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
