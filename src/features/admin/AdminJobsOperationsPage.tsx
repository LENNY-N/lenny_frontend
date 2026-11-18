import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { AdminActivityEvent, AdminDashboardMetrics, PageResponse } from '@/api/types';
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

const REQUEST_STATUS_ORDER = [
  'DRAFT',
  'AWAITING_POSTING_FEE',
  'OPEN',
  'PROVIDER_SELECTED',
  'CANCELLED',
];

const BOOKING_STATUS_ORDER = [
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETION_PENDING',
  'COMPLETED',
  'UNDER_REVIEW',
  'CANCELLED',
];

const JOB_EVENT_PRESETS = [
  { value: '', label: 'All Events' },
  { value: 'SERVICE_REQUEST_PUBLISHED', label: 'Request Published' },
  { value: 'BOOKING_CONFIRMED', label: 'Booking Confirmed' },
  { value: 'BOOKING_COMPLETED', label: 'Booking Completed' },
  { value: 'BOOKING_UNDER_REVIEW', label: 'Booking Under Review' },
];

/**
 * Admin Jobs & Bookings Operations Ledger (`/admin/jobs`)
 * matching Figma `2130:9794` and `docs/screens/admin/admin-jobs-operations.md`.
 */
export function AdminJobsOperationsPage() {
  const { httpClient } = useAuthSession();
  const { setNavCounts } = useAdminShell();

  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [metricsError, setMetricsError] = useState<unknown>(null);

  const [eventsPage, setEventsPage] = useState<PageResponse<AdminActivityEvent> | null>(null);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<unknown>(null);

  const [selectedEvent, setSelectedEvent] = useState<AdminActivityEvent | null>(null);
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
        setNavCounts({
          pendingVerifications: data.verificationCounts.PENDING ?? 0,
          activeJobs:
            (data.requestCounts.OPEN ?? 0) +
            (data.bookingCounts.CONFIRMED ?? 0) +
            (data.bookingCounts.IN_PROGRESS ?? 0),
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

  const loadEvents = useCallback(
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
          setSelectedEvent((current) => {
            if (current && data.items.some((item) => item.id === current.id)) {
              return current;
            }
            return data.items[0] ?? null;
          });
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
    loadEvents(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadEvents]);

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

  const requestKeys = metrics
    ? Array.from(new Set([...REQUEST_STATUS_ORDER, ...Object.keys(metrics.requestCounts)]))
    : REQUEST_STATUS_ORDER;
  const bookingKeys = metrics
    ? Array.from(new Set([...BOOKING_STATUS_ORDER, ...Object.keys(metrics.bookingCounts)]))
    : BOOKING_STATUS_ORDER;

  const showSupportShortcut = Boolean(
    (metrics?.bookingCounts.UNDER_REVIEW ?? 0) > 0 ||
      selectedEvent?.eventType.includes('UNDER_REVIEW') ||
      selectedEvent?.subjectType === 'BOOKING' ||
      selectedEvent?.subjectType === 'SUPPORT_CASE',
  );

  return (
    <div className={styles.pageStack}>
      <Card padding="md" className={styles.contextCard}>
        <div className={styles.contextTopRow}>
          <div className={styles.headingBlock}>
            <h1 className={styles.pageTitle}>Jobs &amp; Bookings Operations</h1>
            <p className={styles.pageSubtitle}>
              Authoritative service request and booking status aggregates paired with the immutable platform audit ledger.
            </p>
          </div>
          <Badge tone="success">Live Audit Stream</Badge>
        </div>
      </Card>

      <ProblemAlert error={metricsError} fallbackTitle="Unable to load job & booking metrics" />

      {metricsLoading ? (
        <div className={styles.skeletonGrid}>
          <Skeleton height="180px" radius="lg" label="Loading service request counts" />
          <Skeleton height="180px" radius="lg" />
          <Skeleton height="180px" radius="lg" />
          <Skeleton height="180px" radius="lg" />
        </div>
      ) : metrics ? (
        <section className={styles.kpiGrid4} aria-label="Service request and booking aggregates">
          <Card padding="md" className={styles.kpiCard}>
            <div>
              <p className={styles.kpiLabel}>Service Requests</p>
              <p className={styles.kpiValue}>
                {sumMetricCounts(metrics.requestCounts).toLocaleString('en-US')}
              </p>
            </div>
            <div className={styles.breakdownList}>
              {requestKeys.map((key) => (
                <div key={key} className={styles.breakdownRow}>
                  <span>{humanizeEnumLabel(key)}</span>
                  <span className={styles.breakdownValue}>{metrics.requestCounts[key] ?? 0}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card padding="md" className={styles.kpiCard}>
            <div>
              <p className={styles.kpiLabel}>Bookings</p>
              <p className={styles.kpiValue}>
                {sumMetricCounts(metrics.bookingCounts).toLocaleString('en-US')}
              </p>
            </div>
            <div className={styles.breakdownList}>
              {bookingKeys.map((key) => (
                <div key={key} className={styles.breakdownRow}>
                  <span>{humanizeEnumLabel(key)}</span>
                  <span className={styles.breakdownValue}>{metrics.bookingCounts[key] ?? 0}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card padding="md" className={styles.kpiCard}>
            <div>
              <p className={styles.kpiLabel}>Completed Services</p>
              <p className={styles.kpiValue}>{metrics.completedServices.toLocaleString('en-US')}</p>
            </div>
            <p className={styles.sectionSubtitle}>
              Confirmed bookings verified complete by customers across all districts.
            </p>
          </Card>

          <Card padding="md" className={styles.kpiCard}>
            <div>
              <p className={styles.kpiLabel}>Cancellations</p>
              <p className={styles.kpiValue}>{metrics.cancellationCount.toLocaleString('en-US')}</p>
            </div>
            <div className={styles.breakdownList}>
              <div className={styles.breakdownRow}>
                <span>Open Support Cases</span>
                <span className={styles.breakdownValue}>{metrics.openSupportCases}</span>
              </div>
              <Link to="/admin/support" className={styles.inlineLink}>
                Open Support &amp; Moderation
              </Link>
            </div>
          </Card>
        </section>
      ) : null}

      <div className={styles.split7_5}>
        <Card padding="md">
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Request &amp; Booking Audit Ledger</h2>
              <p className={styles.sectionSubtitle}>
                Newest-first audit stream filtered by event type and actor UUID.
              </p>
            </div>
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
                  placeholder="Actor UUID"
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

            <div className={styles.quickChipRow} role="group" aria-label="Job and booking event presets">
              {JOB_EVENT_PRESETS.map((preset) => {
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
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </form>

          <div style={{ marginTop: 'var(--space-4)' }}>
            <ProblemAlert error={eventsError} fallbackTitle="Unable to load audit ledger" />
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
                      <th scope="col">Event Type</th>
                      <th scope="col">Subject</th>
                      <th scope="col">Actor Account</th>
                      <th scope="col">Occurred At</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eventsPage.items.map((evt) => {
                      const isSelected = selectedEvent?.id === evt.id;
                      return (
                        <tr
                          key={evt.id}
                          className={`${styles.tableRowSelectable} ${
                            isSelected ? styles.tableRowSelected : ''
                          }`.trim()}
                        >
                          <td className={styles.monoId}>{evt.id}</td>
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
                          <td className="lenny-tabular-nums">{formatEatDateTime(evt.occurredAt)}</td>
                          <td>
                            <Button
                              size="sm"
                              variant={isSelected ? 'primary' : 'secondary'}
                              aria-label={`Inspect ${evt.id}`}
                              onClick={() => setSelectedEvent(evt)}
                            >
                              Inspect
                            </Button>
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
                  {eventsPage.totalItems} events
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
                title="No audit events match this filter"
                description="Reset filters to inspect all recorded service request and booking activity."
                action={
                  appliedEventType || appliedActorId ? (
                    <Button size="sm" variant="secondary" onClick={handleResetFilters}>
                      Reset Filters
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : null}
        </Card>

        <aside className={styles.splitInspectorSticky} aria-label="Audit event inspector">
          <Card padding="md">
            <div className={styles.inspectorHeader}>
              <div>
                <h2 className={styles.inspectorTitle}>Event Detail Inspector</h2>
                <p className={styles.sectionSubtitle}>
                  Selected audit record and moderation shortcuts
                </p>
              </div>
              {selectedEvent ? (
                <Badge tone={getStatusBadgeTone(selectedEvent.eventType)}>
                  {selectedEvent.subjectType}
                </Badge>
              ) : null}
            </div>

            {selectedEvent ? (
              <div className={styles.formStack} style={{ marginTop: 'var(--space-4)' }}>
                <div className={styles.metaGrid}>
                  <div className={styles.metaItem}>
                    <span className={styles.metaKey}>Event ID</span>
                    <span className={`${styles.metaVal} ${styles.monoId}`}>{selectedEvent.id}</span>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaKey}>Event Type</span>
                    <span className={styles.metaVal}>{selectedEvent.eventType}</span>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaKey}>Subject Type</span>
                    <span className={styles.metaVal}>{selectedEvent.subjectType}</span>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaKey}>Subject ID</span>
                    <span className={`${styles.metaVal} ${styles.monoId}`}>
                      {selectedEvent.subjectId}
                    </span>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaKey}>Actor Account ID</span>
                    <span className={`${styles.metaVal} ${styles.monoId}`}>
                      {selectedEvent.actorAccountId ?? 'System'}
                    </span>
                    {selectedEvent.actorAccountId ? (
                      <Link
                        to={`/admin/users?accountId=${encodeURIComponent(selectedEvent.actorAccountId)}`}
                        className={styles.inlineLink}
                      >
                        Inspect Actor Account
                      </Link>
                    ) : null}
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaKey}>Occurred At (EAT)</span>
                    <span className={styles.metaVal}>
                      {formatEatDateTime(selectedEvent.occurredAt)}
                    </span>
                  </div>
                </div>

                <div className={styles.complianceNotice}>
                  Administrators cannot alter agreed service prices or booking contracts directly. Disputed booking reviews occur strictly in Support &amp; Moderation.
                </div>

                {showSupportShortcut ? (
                  <Link
                    to="/admin/support"
                    className={getButtonClassName({ variant: 'primary', size: 'md', fullWidth: true })}
                  >
                    Open Support &amp; Moderation
                  </Link>
                ) : null}
              </div>
            ) : (
              <div style={{ marginTop: 'var(--space-4)' }}>
                <EmptyState
                  title="No event selected"
                  description="Select an entry from the audit ledger to inspect its identifiers and linked moderation paths."
                />
              </div>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
