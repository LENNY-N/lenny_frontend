import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { AdminActivityEvent, AdminDashboardMetrics, PageResponse } from '@/api/types';
import { useLanguage } from '@/app/Providers';
import { useAdminShell } from '@/app/shells/AdminShell';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  getButtonClassName,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import {
  formatEatDateTime,
  getAdminDashboard,
  getStatusBadgeTone,
  humanizeEnumLabel,
  listAdminAuditEvents,
  sumMetricCounts,
} from './adminService';
import styles from './AdminConsole.module.css';

const QUICK_EVENT_FILTERS = [
  { value: '', labelEn: 'All Events', labelAm: 'ሁሉም ክስተቶች' },
  { value: 'VERIFICATION_SUBMITTED', labelEn: 'Verification Submitted', labelAm: 'ማረጋገጫ ቀርቧል' },
  { value: 'VERIFICATION_DECIDED', labelEn: 'Verification Decided', labelAm: 'ማረጋገጫ ተወስኗል' },
  { value: 'BOOKING_CONFIRMED', labelEn: 'Booking Confirmed', labelAm: 'ቀጠሮ ተረጋግጧል' },
  { value: 'ACCOUNT_STATUS_CHANGED', labelEn: 'Account Status Changed', labelAm: 'የመለያ ሁኔታ ተቀይሯል' },
];

function getAdminGreetingName(email: string | undefined): string {
  if (!email) return 'Administrator';
  const prefix = email.split('@')[0]?.trim();
  return prefix && prefix.length > 0 ? prefix : 'Administrator';
}

function getAuditSubjectLink(event: AdminActivityEvent): { to: string; label: string } {
  if (event.subjectType === 'VERIFICATION') {
    return { to: `/admin/verifications/${event.subjectId}`, label: 'Review' };
  }
  if (event.subjectType === 'BOOKING' || event.subjectType === 'REQUEST') {
    return { to: '/admin/jobs', label: 'Jobs Ledger' };
  }
  if (event.subjectType === 'SUPPORT_CASE' || event.subjectType === 'REPORT') {
    return { to: '/admin/support', label: 'Support' };
  }
  if (event.actorAccountId) {
    return { to: `/admin/users?accountId=${encodeURIComponent(event.actorAccountId)}`, label: 'Account' };
  }
  return { to: '/admin/users', label: 'Inspect' };
}

/**
 * Admin Dashboard Overview (`/admin`) matching Figma Page 15 (`2130:5601`)
 * and `docs/screens/admin/admin-overview-dashboard.md`.
 */
export function AdminOverviewPage() {
  const { language } = useLanguage();
  const isAm = language === 'AM';
  const { httpClient, session } = useAuthSession();
  const { setNavCounts } = useAdminShell();

  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [metricsError, setMetricsError] = useState<unknown>(null);

  const [eventsPage, setEventsPage] = useState<PageResponse<AdminActivityEvent> | null>(null);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<unknown>(null);

  const [draftEventType, setDraftEventType] = useState('');
  const [draftActorId, setDraftActorId] = useState('');
  const [appliedEventType, setAppliedEventType] = useState('');
  const [appliedActorId, setAppliedActorId] = useState('');
  const [page, setPage] = useState(0);

  const eventTypeInputId = useId();
  const actorIdInputId = useId();

  useEffect(() => {
    const controller = new AbortController();
    setMetricsLoading(true);
    setMetricsError(null);

    getAdminDashboard(httpClient, controller.signal)
      .then((data) => {
        setMetrics(data);
        setMetricsLoading(false);
        const activeJobs =
          (data.requestCounts.OPEN ?? 0) +
          (data.bookingCounts.CONFIRMED ?? 0) +
          (data.bookingCounts.IN_PROGRESS ?? 0);
        setNavCounts({
          pendingVerifications: data.verificationCounts.PENDING ?? 0,
          activeJobs,
          openModeration: (data.openReports ?? 0) + (data.openSupportCases ?? 0),
        });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setMetricsError(err);
        setMetricsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [httpClient, setNavCounts]);

  const loadAuditEvents = useCallback(
    (signal?: AbortSignal) => {
      setEventsLoading(true);
      setEventsError(null);

      listAdminAuditEvents(
        httpClient,
        {
          eventType: appliedEventType,
          actorId: appliedActorId,
          page,
          size: 20,
        },
        signal,
      )
        .then((data) => {
          setEventsPage(data);
          setEventsLoading(false);
        })
        .catch((err: unknown) => {
          if (signal?.aborted) return;
          setEventsError(err);
          setEventsLoading(false);
        });
    },
    [appliedActorId, appliedEventType, httpClient, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadAuditEvents(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadAuditEvents]);

  const handleFilterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(0);
    setAppliedEventType(draftEventType.trim());
    setAppliedActorId(draftActorId.trim());
  };

  const handleResetFilters = () => {
    setDraftEventType('');
    setDraftActorId('');
    setAppliedEventType('');
    setAppliedActorId('');
    setPage(0);
  };

  const adminName = getAdminGreetingName(session.user?.email);
  const eatNowText = useMemo(
    () =>
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Addis_Ababa',
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date()),
    [],
  );

  const totalAccounts = metrics ? metrics.totalCustomers + metrics.totalProviders : 0;
  const pendingVerifications = metrics?.verificationCounts.PENDING ?? 0;
  const approvedVerifications = metrics?.verificationCounts.APPROVED ?? 0;
  const rejectedVerifications = metrics?.verificationCounts.REJECTED ?? 0;
  const totalRequests = sumMetricCounts(metrics?.requestCounts);
  const totalBookings = sumMetricCounts(metrics?.bookingCounts);
  const successfulFees = metrics?.postingFeeCounts.SUCCESSFUL ?? 0;
  const pendingFees = metrics?.postingFeeCounts.PENDING ?? 0;
  const openAttentionTotal =
    pendingVerifications + (metrics?.openSupportCases ?? 0) + (metrics?.openReports ?? 0);

  return (
    <div className={styles.pageStack}>
      <Card padding="md" className={styles.contextCard}>
        <div className={styles.contextTopRow}>
          <div className={styles.headingBlock}>
            <h1 className={styles.pageTitle}>
              {isAm ? `እንኳን ደህና መጡ፣ ${adminName}።` : `Welcome back, ${adminName}.`}
            </h1>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'በአዲስ አበባ ውስጥ ያሉ የመለያ፣ የማረጋገጫ፣ የስራ እና የክትትል መረጃዎች።'
                : 'Operational metrics, compliance queues, and immutable audit events across Addis Ababa.'}
            </p>
          </div>

          <div className={styles.contextMetaCol}>
            <Badge tone="success">
              {isAm ? 'ቀጥታ አሠራር · አዲስ አበባ (EAT UTC+03:00)' : 'LIVE OPERATIONS · ADDIS ABABA (EAT UTC+03:00)'}
            </Badge>
            <div className={styles.eatClockWidget} aria-label="Addis Ababa system time">
              <span className={styles.eatClockLabel}>EAT (UTC+03:00)</span>
              <span className={styles.eatClockValue}>{eatNowText}</span>
            </div>
          </div>
        </div>

        <nav className={styles.jumpStrip} aria-label="Quick console sections">
          <Link to="/admin" className={`${styles.jumpPill} ${styles.jumpPillActive}`}>
            {isAm ? 'አጠቃላይ እይታ' : 'Overview'}
          </Link>
          <Link to="/admin/verifications" className={styles.jumpPill}>
            <span>{isAm ? 'ማረጋገጫዎች' : 'Verifications'}</span>
            {metrics ? <span className={styles.jumpCount}>{pendingVerifications}</span> : null}
          </Link>
          <Link to="/admin/users" className={styles.jumpPill}>
            {isAm ? 'ተጠቃሚዎች' : 'Users'}
          </Link>
          <Link to="/admin/jobs" className={styles.jumpPill}>
            <span>{isAm ? 'ስራዎች እና ቀጠሮዎች' : 'Jobs'}</span>
            {metrics ? (
              <span className={styles.jumpCount}>{metrics.requestCounts.OPEN ?? 0}</span>
            ) : null}
          </Link>
          <Link to="/admin/payments" className={styles.jumpPill}>
            {isAm ? 'የማስታወቂያ ክፍያዎች' : 'Posting Fees'}
          </Link>
          <Link to="/admin/support" className={styles.jumpPill}>
            <span>{isAm ? 'ድጋፍ እና ክትትል' : 'Support & Moderation'}</span>
            {metrics ? (
              <span className={styles.jumpCount}>
                {(metrics.openSupportCases ?? 0) + (metrics.openReports ?? 0)}
              </span>
            ) : null}
          </Link>
          <Link to="/admin/settings" className={styles.jumpPill}>
            {isAm ? 'ቅንብሮች' : 'Settings'}
          </Link>
        </nav>
      </Card>

      <ProblemAlert error={metricsError} fallbackTitle="Unable to load admin metrics" />

      {metricsLoading ? (
        <div className={styles.skeletonGrid} aria-label="Loading dashboard metrics">
          <Skeleton height="164px" radius="lg" label="Loading accounts metric" />
          <Skeleton height="164px" radius="lg" />
          <Skeleton height="164px" radius="lg" />
          <Skeleton height="164px" radius="lg" />
        </div>
      ) : metrics ? (
        <>
          <section className={styles.kpiGrid4} aria-label="Platform key performance indicators">
            <Card padding="md" className={styles.kpiCard}>
              <div>
                <div className={styles.kpiTop}>
                  <p className={styles.kpiLabel}>Total Accounts</p>
                  <span className={styles.kpiIconBox} aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                      <circle cx="8" cy="6.5" r="3" stroke="currentColor" strokeWidth="1.6" />
                      <path
                        d="M2.5 16.5C2.5 13.7 4.9 12 8 12C11.1 12 13.5 13.7 13.5 16.5"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                </div>
                <p className={styles.kpiValue}>{totalAccounts.toLocaleString('en-US')}</p>
              </div>
              <div className={styles.kpiBreakdown}>
                <span>{metrics.totalCustomers.toLocaleString('en-US')} Customers</span>
                <span aria-hidden="true">·</span>
                <span>{metrics.totalProviders.toLocaleString('en-US')} Providers</span>
              </div>
            </Card>

            <Card
              padding="md"
              className={`${styles.kpiCard} ${pendingVerifications > 0 ? styles.kpiCardWarm : ''}`.trim()}
            >
              <div>
                <div className={styles.kpiTop}>
                  <p className={styles.kpiLabel}>Verifications Queue</p>
                  <span
                    className={`${styles.kpiIconBox} ${pendingVerifications > 0 ? styles.kpiIconBoxWarm : ''}`.trim()}
                    aria-hidden="true"
                  >
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                      <path
                        d="M10 2.5L16.5 5V9.8C16.5 13.9 13.7 16.8 10 17.8C6.3 16.8 3.5 13.9 3.5 9.8V5L10 2.5Z"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                    </svg>
                  </span>
                </div>
                <p className={styles.kpiValue}>{pendingVerifications.toLocaleString('en-US')}</p>
              </div>
              <div className={styles.breakdownList}>
                <div className={styles.breakdownRow}>
                  <span>Pending Review</span>
                  <span className={styles.breakdownValue}>{pendingVerifications} Pending</span>
                </div>
                <div className={styles.breakdownRow}>
                  <span>Approved</span>
                  <span className={styles.breakdownValue}>{approvedVerifications} Approved</span>
                </div>
                <div className={styles.breakdownRow}>
                  <span>Rejected</span>
                  <span className={styles.breakdownValue}>{rejectedVerifications} Rejected</span>
                </div>
              </div>
            </Card>

            <Card padding="md" className={styles.kpiCard}>
              <div>
                <div className={styles.kpiTop}>
                  <p className={styles.kpiLabel}>Jobs &amp; Bookings</p>
                  <span className={styles.kpiIconBox} aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                      <rect x="2.5" y="6" width="15" height="10.5" rx="2" stroke="currentColor" strokeWidth="1.6" />
                      <path d="M7 6V4.5C7 3.7 7.7 3 8.5 3H11.5C12.3 3 13 3.7 13 4.5V6" stroke="currentColor" strokeWidth="1.6" />
                    </svg>
                  </span>
                </div>
                <p className={styles.kpiValue}>
                  {(totalRequests + totalBookings).toLocaleString('en-US')}
                </p>
              </div>
              <div className={styles.breakdownList}>
                <div className={styles.breakdownRow}>
                  <span>Completed Services</span>
                  <span className={styles.breakdownValue}>{metrics.completedServices}</span>
                </div>
                <div className={styles.breakdownRow}>
                  <span>Cancellations</span>
                  <span className={styles.breakdownValue}>{metrics.cancellationCount}</span>
                </div>
                <div className={styles.breakdownRow}>
                  <span>Open Requests / Active Bookings</span>
                  <span className={styles.breakdownValue}>
                    {metrics.requestCounts.OPEN ?? 0} /{' '}
                    {(metrics.bookingCounts.CONFIRMED ?? 0) + (metrics.bookingCounts.IN_PROGRESS ?? 0)}
                  </span>
                </div>
              </div>
            </Card>

            <Card padding="md" className={styles.kpiCard}>
              <div>
                <div className={styles.kpiTop}>
                  <p className={styles.kpiLabel}>Posting Fees &amp; Moderation</p>
                  <span className={styles.kpiIconBox} aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                      <rect x="2.5" y="4.5" width="15" height="11" rx="2" stroke="currentColor" strokeWidth="1.6" />
                      <path d="M2.5 8.5H17.5" stroke="currentColor" strokeWidth="1.6" />
                    </svg>
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginTop: 'var(--space-1)' }}>
                  {metrics.averageProviderRating === null ? (
                    <Badge tone="neutral">Unrated</Badge>
                  ) : (
                    <p className={styles.kpiValue}>{metrics.averageProviderRating.toFixed(1)}</p>
                  )}
                  <span style={{ fontSize: 'var(--text-caption-size)', color: 'var(--color-text-muted)' }}>
                    Avg. Provider Rating
                  </span>
                </div>
              </div>
              <div className={styles.breakdownList}>
                <div className={styles.breakdownRow}>
                  <span>Posting Fees</span>
                  <span className={styles.breakdownValue}>
                    {successfulFees} Successful · {pendingFees} Pending
                  </span>
                </div>
                <div className={styles.breakdownRow}>
                  <span>Open Reports</span>
                  <span className={styles.breakdownValue}>{metrics.openReports}</span>
                </div>
                <div className={styles.breakdownRow}>
                  <span>Open Support Cases</span>
                  <span className={styles.breakdownValue}>{metrics.openSupportCases}</span>
                </div>
                <div className={styles.breakdownRow}>
                  <span>Active Categories</span>
                  <span className={styles.breakdownValue}>{metrics.activeCategories}</span>
                </div>
              </div>
            </Card>
          </section>

          <Card padding="md">
            <div className={styles.sectionHeader}>
              <div>
                <h2 className={styles.sectionTitle}>Needs Attention Queue</h2>
                <p className={styles.sectionSubtitle}>
                  Direct administrative work items across verification review, support, and moderation.
                </p>
              </div>
              <Badge tone={openAttentionTotal > 0 ? 'warning' : 'success'}>
                {openAttentionTotal} Actionable Items
              </Badge>
            </div>

            <div className={styles.attentionGrid}>
              <div className={styles.attentionTile}>
                <div>
                  <h3 className={styles.attentionTileTitle}>Pending Verifications</h3>
                  <p className={styles.attentionTileCopy}>
                    {pendingVerifications} provider or customer submissions awaiting administrative document review.
                  </p>
                </div>
                <Link
                  to="/admin/verifications"
                  className={getButtonClassName({ variant: 'primary', size: 'sm', fullWidth: true })}
                >
                  Review Verifications ({pendingVerifications})
                </Link>
              </div>

              <div className={styles.attentionTile}>
                <div>
                  <h3 className={styles.attentionTileTitle}>Support Case Triage</h3>
                  <p className={styles.attentionTileCopy}>
                    {metrics.openSupportCases} support or booking review cases awaiting administrative resolution notes.
                  </p>
                </div>
                <Link
                  to="/admin/support"
                  className={getButtonClassName({ variant: 'secondary', size: 'sm', fullWidth: true })}
                >
                  View Support Cases ({metrics.openSupportCases})
                </Link>
              </div>

              <div className={styles.attentionTile}>
                <div>
                  <h3 className={styles.attentionTileTitle}>Open Moderation Reports</h3>
                  <p className={styles.attentionTileCopy}>
                    {metrics.openReports} user or request safety reports queued for compliance triage.
                  </p>
                </div>
                <Link
                  to="/admin/support"
                  className={getButtonClassName({ variant: 'secondary', size: 'sm', fullWidth: true })}
                >
                  Inspect Reports ({metrics.openReports})
                </Link>
              </div>
            </div>
          </Card>
        </>
      ) : null}

      <Card padding="md">
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle}>Recent Audit Events</h2>
            <p className={styles.sectionSubtitle}>
              Newest-first platform activity ledger. Secrets, message bodies, and evidence bytes are omitted.
            </p>
          </div>
          <Link to="/admin/jobs" className={styles.inlineLink}>
            Open Jobs Operations Ledger
          </Link>
        </div>

        <form onSubmit={handleFilterSubmit}>
          <div className={styles.filterToolbar}>
            <div className={styles.filterField}>
              <label htmlFor={eventTypeInputId} className={styles.fieldLabel}>
                Event Type
              </label>
              <input
                id={eventTypeInputId}
                type="text"
                className={styles.input}
                placeholder="e.g. BOOKING_CONFIRMED"
                value={draftEventType}
                onChange={(e) => setDraftEventType(e.target.value)}
              />
            </div>

            <div className={styles.filterField}>
              <label htmlFor={actorIdInputId} className={styles.fieldLabel}>
                Actor Account ID
              </label>
              <input
                id={actorIdInputId}
                type="text"
                className={styles.input}
                placeholder="UUID (optional)"
                value={draftActorId}
                onChange={(e) => setDraftActorId(e.target.value)}
              />
            </div>

            <div className={styles.filterActions}>
              <Button type="submit" variant="primary" size="md">
                Apply Filters
              </Button>
              <Button type="button" variant="secondary" size="md" onClick={handleResetFilters}>
                Reset
              </Button>
            </div>
          </div>

          <div className={styles.quickChipRow} role="group" aria-label="Quick audit presets">
            {QUICK_EVENT_FILTERS.map((preset) => {
              const active = appliedEventType === preset.value;
              return (
                <button
                  key={preset.value || 'all'}
                  type="button"
                  aria-pressed={active}
                  className={`${styles.quickChip} ${active ? styles.quickChipActive : ''}`.trim()}
                  onClick={() => {
                    setDraftEventType(preset.value);
                    setAppliedEventType(preset.value);
                    setPage(0);
                  }}
                >
                  {isAm ? preset.labelAm : preset.labelEn}
                </button>
              );
            })}
          </div>
        </form>

        <div style={{ marginTop: 'var(--space-4)' }}>
          <ProblemAlert error={eventsError} fallbackTitle="Unable to load audit events" />
        </div>

        {eventsLoading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-4)' }}>
            <Skeleton height="44px" />
            <Skeleton height="44px" />
            <Skeleton height="44px" />
          </div>
        ) : eventsPage && eventsPage.items.length > 0 ? (
          <>
            <div className={styles.tableWrap} style={{ marginTop: 'var(--space-4)' }}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Event ID</th>
                    <th scope="col">Occurred At (EAT)</th>
                    <th scope="col">Event Type</th>
                    <th scope="col">Subject</th>
                    <th scope="col">Actor Account</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {eventsPage.items.map((evt) => {
                    const actionLink = getAuditSubjectLink(evt);
                    return (
                      <tr key={evt.id}>
                        <td className={styles.monoId}>{evt.id}</td>
                        <td className="lenny-tabular-nums">{formatEatDateTime(evt.occurredAt)}</td>
                        <td>
                          <Badge tone={getStatusBadgeTone(evt.eventType)}>
                            {humanizeEnumLabel(evt.eventType)}
                          </Badge>
                        </td>
                        <td>
                          <div>{evt.subjectType}</div>
                          <div className={styles.monoId}>{evt.subjectId}</div>
                        </td>
                        <td className={styles.monoId}>{evt.actorAccountId ?? 'System'}</td>
                        <td>
                          <Link to={actionLink.to} className={styles.inlineLink}>
                            {actionLink.label}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className={styles.paginationBar}>
              <span className={styles.paginationMeta}>
                Page {eventsPage.page + 1} of {Math.max(1, eventsPage.totalPages)} ·{' '}
                {eventsPage.totalItems.toLocaleString('en-US')} total events
              </span>
              <div className={styles.paginationControls}>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!eventsPage.hasNext}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        ) : !eventsError ? (
          <div style={{ marginTop: 'var(--space-4)' }}>
            <EmptyState
              title="No matching audit events"
              description="Adjust or clear the Event Type or Actor Account ID filter to inspect earlier platform activity."
              action={
                appliedEventType || appliedActorId ? (
                  <Button variant="secondary" size="sm" onClick={handleResetFilters}>
                    Reset Filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : null}
      </Card>
    </div>
  );
}
