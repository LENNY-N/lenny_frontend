import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatEtb } from '@/api/money';
import type {
  CategoryResponse,
  CustomerBookingResponse,
  CustomerServiceRequestResponse,
  PageResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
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
import { createCustomerRequestsService } from '@/features/requests/customerRequestsService';
import { formatCategoryPath } from '@/features/requests/formValidation';
import { createCustomerProposalsService } from './customerProposalsService';
import styles from './CustomerJobsProposals.module.css';

type FilterTab = 'ALL' | 'REQUESTS' | 'BOOKINGS' | 'HISTORY';

function getStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'CONFIRMED':
    case 'COMPLETED':
    case 'OPEN':
    case 'ACCEPTED':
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
    case 'DECLINED':
    case 'REJECTED':
    case 'WITHDRAWN':
    case 'EXPIRED':
      return 'danger';
    default:
      return 'neutral';
  }
}

function formatBudgetRange(req: CustomerServiceRequestResponse): string {
  if (req.budgetMin !== null && req.budgetMax !== null) {
    return `${formatEtb(req.budgetMin)} – ${formatEtb(req.budgetMax)}`;
  }
  if (req.budgetMin !== null) {
    return `From ${formatEtb(req.budgetMin)}`;
  }
  if (req.budgetMax !== null) {
    return `Up to ${formatEtb(req.budgetMax)}`;
  }
  return '—';
}

function formatScheduleWindow(startIso: string, endIso: string, isAm: boolean): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime())) return startIso;
  const datePart = new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(start);
  const timeFmt = new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} · ${timeFmt.format(start)} – ${
    Number.isNaN(end.getTime()) ? '' : timeFmt.format(end)
  }`;
}

type UnifiedItem =
  | { kind: 'request'; sortAt: string; item: CustomerServiceRequestResponse }
  | { kind: 'booking'; sortAt: string; item: CustomerBookingResponse };

const ACTIVE_REQUEST_STATUSES = new Set([
  'DRAFT',
  'AWAITING_POSTING_FEE',
  'OPEN',
  'PROVIDER_SELECTED',
]);
const ACTIVE_BOOKING_STATUSES = new Set([
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETION_PENDING',
  'UNDER_REVIEW',
]);
const HISTORY_BOOKING_STATUSES = new Set(['COMPLETED', 'CANCELLED']);

/**
 * Customer My Jobs & Requests (`/customer/jobs`) matching Figma Page 8 (`2130:3017`)
 * reconciled with `PRODUCT.md` (zero excluded escrow/wallet/payout copy).
 */
export function CustomerJobsPage() {
  const { language } = useLanguage();
  const { httpClient } = useAuthSession();
  const requestsService = useMemo(() => createCustomerRequestsService(httpClient), [httpClient]);
  const proposalsService = useMemo(() => createCustomerProposalsService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [requestsPage, setRequestsPage] =
    useState<PageResponse<CustomerServiceRequestResponse> | null>(null);
  const [bookingsPage, setBookingsPage] =
    useState<PageResponse<CustomerBookingResponse> | null>(null);
  const [requests, setRequests] = useState<CustomerServiceRequestResponse[]>([]);
  const [bookings, setBookings] = useState<CustomerBookingResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  const searchId = useId();
  const statusId = useId();
  const sortId = useId();

  const loadJobs = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setError(null);
      try {
        const [reqRes, bookRes, catRes] = await Promise.all([
          requestsService.listRequests(0, 20, signal),
          proposalsService.listBookings({ page: 0, size: 20 }, signal),
          requestsService.getCategories(signal).catch(() => []),
        ]);
        if (signal?.aborted) return;

        setRequestsPage(reqRes);
        setBookingsPage(bookRes);
        setRequests(reqRes.items);
        setBookings(bookRes.items);
        setCategories(catRes.filter((c) => c.active));
        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setError(err);
        setIsLoading(false);
      }
    },
    [proposalsService, requestsService],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadJobs(controller.signal);
    return () => controller.abort();
  }, [loadJobs]);

  const handleLoadMore = async () => {
    if (isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const tasks: Promise<void>[] = [];
      if (requestsPage?.hasNext) {
        tasks.push(
          requestsService.listRequests(requestsPage.page + 1, 20).then((next) => {
            setRequestsPage(next);
            setRequests((prev) => [...prev, ...next.items]);
          }),
        );
      }
      if (bookingsPage?.hasNext) {
        tasks.push(
          proposalsService.listBookings({ page: bookingsPage.page + 1, size: 20 }).then((next) => {
            setBookingsPage(next);
            setBookings((prev) => [...prev, ...next.items]);
          }),
        );
      }
      await Promise.all(tasks);
    } catch (err) {
      setError(err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const activeRequestsCount = useMemo(
    () => requests.filter((r) => ACTIVE_REQUEST_STATUSES.has(r.status)).length,
    [requests],
  );
  const openRequestsCount = useMemo(
    () => requests.filter((r) => r.status === 'OPEN').length,
    [requests],
  );
  const activeBookingsCount = useMemo(
    () => bookings.filter((b) => ACTIVE_BOOKING_STATUSES.has(b.status)).length,
    [bookings],
  );
  const historyCount = useMemo(
    () =>
      bookings.filter((b) => HISTORY_BOOKING_STATUSES.has(b.status)).length +
      requests.filter((r) => r.status === 'CANCELLED').length,
    [bookings, requests],
  );

  const visibleItems = useMemo(() => {
    const combined: UnifiedItem[] = [
      ...requests.map((item) => ({
        kind: 'request' as const,
        sortAt: item.createdAt,
        item,
      })),
      ...bookings.map((item) => ({
        kind: 'booking' as const,
        sortAt: item.confirmedAt,
        item,
      })),
    ];

    const queryLower = searchQuery.trim().toLowerCase();

    const filtered = combined.filter((entry) => {
      if (activeTab === 'REQUESTS') {
        if (entry.kind !== 'request' || !ACTIVE_REQUEST_STATUSES.has(entry.item.status)) {
          return false;
        }
      } else if (activeTab === 'BOOKINGS') {
        if (entry.kind !== 'booking' || !ACTIVE_BOOKING_STATUSES.has(entry.item.status)) {
          return false;
        }
      } else if (activeTab === 'HISTORY') {
        if (entry.kind === 'booking') {
          if (!HISTORY_BOOKING_STATUSES.has(entry.item.status)) return false;
        } else if (entry.item.status !== 'CANCELLED') {
          return false;
        }
      }

      if (statusFilter && entry.item.status !== statusFilter) {
        return false;
      }

      if (queryLower) {
        const haystack = `${entry.item.description} ${entry.item.generalArea} ${entry.item.id}`.toLowerCase();
        if (!haystack.includes(queryLower)) return false;
      }

      return true;
    });

    filtered.sort((a, b) => {
      const tA = new Date(a.sortAt).getTime() || 0;
      const tB = new Date(b.sortAt).getTime() || 0;
      return sortOrder === 'newest' ? tB - tA : tA - tB;
    });

    return filtered;
  }, [activeTab, bookings, requests, searchQuery, sortOrder, statusFilter]);

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to="/customer" className={styles.breadcrumbLink}>
            {isAm ? 'መነሻ' : 'Home'}
          </Link>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>
            {isAm ? 'የእኔ ስራዎች' : 'My Jobs'}
          </span>
        </nav>

        <header className={styles.headerRow}>
          <div>
            <h1 className={styles.pageTitle}>
              {isAm ? 'የእኔ ስራዎች እና ጥያቄዎች' : 'My Jobs & Requests'}
            </h1>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'የስራ ጥያቄዎችን፣ የባለሙያ ሀሳቦችን እና የተረጋገጡ ቀጠሮዎችን በአንድ ቦታ ያስተዳድሩ።'
                : 'Manage your service requests, review provider proposals, and track confirmed bookings in one place.'}
            </p>
          </div>
          <Link
            to="/customer/requests/new"
            className={getButtonClassName({ variant: 'primary', size: 'md' })}
          >
            {isAm ? '+ አዲስ ስራ ይለጥፉ' : '+ Post a Job'}
          </Link>
        </header>

        {isLoading ? (
          <div
            className={styles.skeletonStack}
            role="status"
            aria-label="Loading customer jobs"
          >
            <div className={styles.kpiGrid}>
              <Skeleton width="100%" height="76px" radius="lg" />
              <Skeleton width="100%" height="76px" radius="lg" />
              <Skeleton width="100%" height="76px" radius="lg" />
              <Skeleton width="100%" height="76px" radius="lg" />
            </div>
            <Skeleton width="100%" height="140px" radius="lg" />
            <Skeleton width="100%" height="140px" radius="lg" />
          </div>
        ) : error ? (
          <ProblemAlert
            error={error}
            fallbackTitle={isAm ? 'የስራ ዝርዝሩን መጫን አልተቻለም' : 'Unable to load your jobs'}
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadJobs()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : (
          <>
            <section className={styles.kpiGrid} aria-label="Job summary counts">
              <div className={styles.kpiCard}>
                <span className={styles.kpiIconBox} aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path
                      d="M4 5.5H16M4 10H16M4 14.5H11"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <div>
                  <p className={styles.kpiLabel}>
                    {isAm ? 'ንቁ ጥያቄዎች' : 'Active Requests'}
                  </p>
                  <p className={`${styles.kpiValue} lenny-tabular-nums`}>{activeRequestsCount}</p>
                </div>
              </div>

              <div className={styles.kpiCard}>
                <span className={styles.kpiIconBox} aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <circle cx="10" cy="10" r="6.5" stroke="currentColor" strokeWidth="1.6" />
                    <path
                      d="M10 6.5V10L12.5 11.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <div>
                  <p className={styles.kpiLabel}>
                    {isAm ? 'ሀሳብ የሚቀበሉ' : 'Open for Proposals'}
                  </p>
                  <p className={`${styles.kpiValue} lenny-tabular-nums`}>{openRequestsCount}</p>
                </div>
              </div>

              <div className={styles.kpiCard}>
                <span className={`${styles.kpiIconBox} ${styles.kpiIconSuccess}`} aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path
                      d="M5 10.5L8.5 14L15 7"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <div>
                  <p className={styles.kpiLabel}>
                    {isAm ? 'ንቁ ቀጠሮዎች' : 'Active Bookings'}
                  </p>
                  <p className={`${styles.kpiValue} lenny-tabular-nums`}>{activeBookingsCount}</p>
                </div>
              </div>

              <div className={styles.kpiCard}>
                <span className={styles.kpiIconBox} aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path
                      d="M4 5.5H16V15.5H4V5.5ZM7 3.5V5.5M13 3.5V5.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <div>
                  <p className={styles.kpiLabel}>
                    {isAm ? 'ታሪክ (የተጠናቀቁ/የተሰረዙ)' : 'History'}
                  </p>
                  <p className={`${styles.kpiValue} lenny-tabular-nums`}>{historyCount}</p>
                </div>
              </div>
            </section>

            <div className={styles.tabsBar}>
              <div className={styles.tabList} role="tablist" aria-label="Filter jobs and bookings">
                {(
                  [
                    {
                      id: 'ALL',
                      label: isAm ? 'ሁሉም' : 'All',
                      count: requests.length + bookings.length,
                    },
                    {
                      id: 'REQUESTS',
                      label: isAm ? 'ጥያቄዎች እና ሀሳቦች' : 'Requests & Proposals',
                      count: activeRequestsCount,
                    },
                    {
                      id: 'BOOKINGS',
                      label: isAm ? 'ቀጠሮዎች' : 'Bookings',
                      count: activeBookingsCount,
                    },
                    {
                      id: 'HISTORY',
                      label: isAm ? 'ታሪክ' : 'History',
                      count: historyCount,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    className={`${styles.tabButton} ${
                      activeTab === tab.id ? styles.tabButtonActive : ''
                    }`.trim()}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    <span>{tab.label}</span>
                    <span className={`${styles.tabCount} lenny-tabular-nums`}>{tab.count}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.filterBar}>
              <div>
                <label htmlFor={searchId} className="lenny-sr-only">
                  Search jobs and requests
                </label>
                <input
                  id={searchId}
                  type="search"
                  className={styles.searchControl}
                  value={searchQuery}
                  placeholder={
                    isAm ? 'በመግለጫ ወይም በክፍለ ከተማ ይፈልጉ...' : 'Search by description or district...'
                  }
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor={statusId} className="lenny-sr-only">
                  Filter by status
                </label>
                <select
                  id={statusId}
                  className={styles.selectControl}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">{isAm ? 'ሁሉም ሁኔታዎች' : 'All Statuses'}</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="AWAITING_POSTING_FEE">AWAITING_POSTING_FEE</option>
                  <option value="OPEN">OPEN</option>
                  <option value="PROVIDER_SELECTED">PROVIDER_SELECTED</option>
                  <option value="CONFIRMED">CONFIRMED</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="COMPLETION_PENDING">COMPLETION_PENDING</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>

              <div>
                <label htmlFor={sortId} className="lenny-sr-only">
                  Sort order
                </label>
                <select
                  id={sortId}
                  className={styles.selectControl}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
                >
                  <option value="newest">{isAm ? 'አዲሱ መጀመሪያ' : 'Most Recent'}</option>
                  <option value="oldest">{isAm ? 'የቆየው መጀመሪያ' : 'Oldest First'}</option>
                </select>
              </div>
            </div>

            {visibleItems.length === 0 ? (
              <Card padding="lg">
                <EmptyState
                  title={isAm ? 'ምንም የሚዛመድ ስራ አልተገኘም' : 'No matching jobs or bookings'}
                  description={
                    isAm
                      ? 'የማጣሪያዎቹን ምርጫ ያስተካክሉ ወይም አዲስ የስራ ጥያቄ ይጀምሩ።'
                      : 'Adjust your tab or search filters, or post a new job request to receive proposals.'
                  }
                  action={
                    <Link
                      to="/customer/requests/new"
                      className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                    >
                      {isAm ? 'ስራ ይለጥፉ' : 'Post a Job'}
                    </Link>
                  }
                />
              </Card>
            ) : (
              <div className={styles.listStack}>
                {visibleItems.map((entry) => {
                  if (entry.kind === 'request') {
                    const req = entry.item;
                    const categoryLabel =
                      categories.length > 0
                        ? formatCategoryPath(categories, req.categoryId, language)
                        : req.type === 'DIRECT_INVITATION'
                          ? isAm
                            ? 'ቀጥታ ግብዣ'
                            : 'Direct Invitation'
                          : isAm
                            ? 'የስራ ማስታወቂያ'
                            : 'Job Posting';

                    return (
                      <article key={`req-${req.id}`} className={styles.jobCard}>
                        <div className={styles.jobCardTop}>
                          <div className={styles.jobCardMain}>
                            <div className={styles.badgeRow}>
                              <Badge tone={getStatusTone(req.status)}>{req.status}</Badge>
                              <Badge tone="neutral">
                                {req.type === 'DIRECT_INVITATION'
                                  ? isAm
                                    ? 'ቀጥታ ግብዣ'
                                    : 'Direct Invitation'
                                  : isAm
                                    ? 'የስራ ማስታወቂያ'
                                    : 'Job Posting'}
                              </Badge>
                              {req.invitationStatus ? (
                                <Badge tone={getStatusTone(req.invitationStatus)}>
                                  {isAm ? 'ግብዣ፡ ' : 'Invitation: '}
                                  {req.invitationStatus}
                                </Badge>
                              ) : null}
                            </div>
                            <h2 className={styles.jobTitle}>{req.description}</h2>
                            <div className={styles.metaRow}>
                              <span>{categoryLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {req.generalArea}, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="lenny-tabular-nums">
                                {isAm ? 'ቀን፡ ' : 'Preferred: '}
                                {req.preferredDate}
                              </span>
                            </div>
                          </div>

                          <div className={styles.jobPriceCol}>
                            <span className={styles.priceLabel}>
                              {isAm ? 'የተገመተ በጀት' : 'EXPECTED BUDGET'}
                            </span>
                            <span className={`${styles.priceValue} lenny-tabular-nums`}>
                              {formatBudgetRange(req)}
                            </span>
                          </div>
                        </div>

                        <div className={styles.jobCardFooter}>
                          <span className={styles.metaRow}>
                            {req.status === 'DRAFT' && req.type === 'JOB_POSTING'
                              ? isAm
                                ? 'ረቂቅ — ከመታተሙ በፊት የማስታወቂያ ክፍያ ያስፈልጋል'
                                : 'Unpublished draft — posting fee required before broadcast'
                              : req.status === 'AWAITING_POSTING_FEE'
                                ? isAm
                                  ? 'የማስታወቂያ ክፍያ በመጠባበቅ ላይ'
                                  : 'Awaiting posting fee verification'
                                : isAm
                                  ? 'ሀሳቦችን እና ዝርዝሮችን ይገምግሙ'
                                  : 'Inspect request details and provider proposals'}
                          </span>

                          <div className={styles.cardActions}>
                            {(req.status === 'DRAFT' || req.status === 'AWAITING_POSTING_FEE') && (
                              <Link
                                to={`/customer/requests/${encodeURIComponent(req.id)}/edit`}
                                className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                              >
                                {isAm ? 'አርም' : 'Edit Draft'}
                              </Link>
                            )}
                            {req.type === 'JOB_POSTING' &&
                            (req.status === 'DRAFT' || req.status === 'AWAITING_POSTING_FEE') ? (
                              <Link
                                to={`/customer/requests/${encodeURIComponent(req.id)}/posting-fee`}
                                className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                              >
                                {isAm ? 'የማስታወቂያ ክፍያ ይክፈሉ' : 'Pay & Publish'}
                              </Link>
                            ) : (
                              <Link
                                to={`/customer/requests/${encodeURIComponent(req.id)}`}
                                className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                              >
                                {req.status === 'OPEN' || req.status === 'PROVIDER_SELECTED'
                                  ? isAm
                                    ? 'ሀሳቦችን ገምግም'
                                    : 'Review Proposals'
                                  : isAm
                                    ? 'ዝርዝር ይመልከቱ'
                                    : 'View Request'}
                              </Link>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  }

                  const booking = entry.item;
                  return (
                    <article key={`book-${booking.id}`} className={styles.jobCard}>
                      <div className={styles.jobCardTop}>
                        <div className={styles.jobCardMain}>
                          <div className={styles.badgeRow}>
                            <Badge tone={getStatusTone(booking.status)}>{booking.status}</Badge>
                            <Badge tone="brand">{isAm ? 'ቀጠሮ' : 'Booking'}</Badge>
                          </div>
                          <h2 className={styles.jobTitle}>{booking.description}</h2>
                          <div className={styles.metaRow}>
                            <span>
                              {booking.generalArea}, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="lenny-tabular-nums">
                              {formatScheduleWindow(
                                booking.scheduledStart,
                                booking.scheduledEnd,
                                isAm,
                              )}
                            </span>
                          </div>
                        </div>

                        <div className={styles.jobPriceCol}>
                          <span className={styles.priceLabel}>
                            {isAm ? 'የተስማሙበት ዋጋ' : 'AGREED PROPOSAL'}
                          </span>
                          <span className={`${styles.priceValue} lenny-tabular-nums`}>
                            {formatEtb(booking.agreedPrice, booking.currency)}
                          </span>
                        </div>
                      </div>

                      <div className={styles.jobCardFooter}>
                        <span className={styles.metaRow}>
                          {booking.cancellationReason
                            ? `${isAm ? 'ምክንያት፡ ' : 'Reason: '}${booking.cancellationReason}`
                            : isAm
                              ? 'የቀጠሮውን ሁኔታ እና የጊዜ መስመር ይመልከቱ'
                              : 'View booking timeline and lifecycle actions'}
                        </span>

                        <div className={styles.cardActions}>
                          <Link
                            to={`/customer/bookings/${encodeURIComponent(booking.id)}`}
                            className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                          >
                            {isAm ? 'ቀጠሮውን ይመልከቱ' : 'View Booking'}
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {(requestsPage?.hasNext || bookingsPage?.hasNext) && (
              <div className={styles.paginationRow}>
                <span className={`${styles.metaRow} lenny-tabular-nums`}>
                  {isAm
                    ? `እየታዩ ያሉ ጥያቄዎች: ${requests.length}/${requestsPage?.totalItems ?? requests.length}`
                    : `Showing ${requests.length} of ${requestsPage?.totalItems ?? requests.length} requests`}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  isLoading={isLoadingMore}
                  onClick={() => void handleLoadMore()}
                >
                  {isAm ? 'ተጨማሪ ጫን' : 'Load More'}
                </Button>
              </div>
            )}

            <div className={styles.privacyFooterNote}>
              <span>
                {isAm
                  ? 'የLENNY የግላዊነት ደረጃ፡ ትክክለኛ የመኖሪያ አድራሻ እና የስልክ ቁጥር ቀጠሮ እስኪረጋገጥ ድረስ ተደብቀው ይቆያሉ።'
                  : 'LENNY Privacy Standard: Exact residential address and phone number remain concealed from providers until you confirm a booking proposal.'}
              </span>
              <Link
                to="/support"
                className={getButtonClassName({ variant: 'ghost', size: 'sm' })}
              >
                {isAm ? 'እርዳታ እና ድጋፍ' : 'Help & Support'}
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
