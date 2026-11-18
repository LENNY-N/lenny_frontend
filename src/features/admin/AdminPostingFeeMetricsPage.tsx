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

const CANONICAL_POSTING_FEE_KEYS = ['SUCCESSFUL', 'PENDING', 'FAILED'] as const;

const POSTING_FEE_EVENT_PRESETS = [
  { value: '', labelEn: 'All Recorded Events', labelAm: 'ሁሉም ክስተቶች' },
  { value: 'POSTING_FEE_PAID', labelEn: 'Posting Fee Paid', labelAm: 'ክፍያ ተፈጽሟል' },
  { value: 'POSTING_FEE_INITIATED', labelEn: 'Posting Fee Initiated', labelAm: 'ክፍያ ተጀምሯል' },
  { value: 'POSTING_FEE_FAILED', labelEn: 'Posting Fee Failed', labelAm: 'ክፍያ አልተሳካም' },
  {
    value: 'SERVICE_REQUEST_PUBLISHED',
    labelEn: 'Request Published',
    labelAm: 'ማስታወቂያ ታትሟል',
  },
];

function getFeeCardIconKind(statusKey: string): 'success' | 'warning' | 'danger' | 'neutral' {
  switch (statusKey) {
    case 'SUCCESSFUL':
      return 'success';
    case 'PENDING':
      return 'warning';
    case 'FAILED':
      return 'danger';
    default:
      return 'neutral';
  }
}

function PostingFeeStatusIcon({ kind }: { kind: 'success' | 'warning' | 'danger' | 'neutral' }) {
  switch (kind) {
    case 'success':
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M7 10.2L9.1 12.3L13.3 8"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'warning':
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M10 6V10.2L12.6 11.8"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'danger':
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M7.6 7.6L12.4 12.4M12.4 7.6L7.6 12.4"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return (
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <rect x="2.5" y="4.5" width="15" height="11" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M2.5 8.5H17.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
  }
}

/**
 * Admin Posting Fee Metrics & Events (`/admin/payments`)
 * matching Figma `2130:10949` and `docs/screens/admin/admin-posting-fee-metrics.md`.
 */
export function AdminPostingFeeMetricsPage() {
  const { language } = useLanguage();
  const isAm = language === 'AM';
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

  const loadDashboardMetrics = useCallback(
    (signal?: AbortSignal) => {
      setMetricsLoading(true);
      setMetricsError(null);

      getAdminDashboard(httpClient, signal)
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
          if (signal?.aborted) return;
          setMetricsError(err);
          setMetricsLoading(false);
        });
    },
    [httpClient, setNavCounts],
  );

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
    loadDashboardMetrics(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadDashboardMetrics]);

  useEffect(() => {
    const controller = new AbortController();
    loadAuditEvents(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadAuditEvents]);

  const handleRefreshAll = () => {
    loadDashboardMetrics();
    loadAuditEvents();
  };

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

  const postingFeeEntries = useMemo(() => {
    if (!metrics) return [];
    const orderedKeys = Array.from(
      new Set([...CANONICAL_POSTING_FEE_KEYS, ...Object.keys(metrics.postingFeeCounts)]),
    );
    return orderedKeys.map((key) => ({
      key,
      label: humanizeEnumLabel(key),
      count: metrics.postingFeeCounts[key] ?? 0,
    }));
  }, [metrics]);

  const totalPostingFeeCount = sumMetricCounts(metrics?.postingFeeCounts);

  return (
    <div className={styles.pageStack}>
      <Card padding="md" className={styles.contextCard}>
        <div className={styles.contextTopRow}>
          <div className={styles.headingBlock}>
            <div className={styles.statusMetaRow}>
              <h1 className={styles.pageTitle}>
                {isAm ? 'የማስታወቂያ ክፍያዎች' : 'Posting Fee Payments'}
              </h1>
              <Badge tone="success">LIVE LEDGER</Badge>
            </div>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'በአዲስ አበባ ክፍት የስራ ማስታወቂያዎች ላይ የተመዘገቡ የማስታወቂያ ክፍያ ሁኔታዎችን እና የኦዲት ክስተቶችን ይከታተሉ።'
                : 'Track authoritative posting fee status aggregates and immutable audit ledger events across Addis Ababa job broadcasts.'}
            </p>
          </div>

          <div className={styles.filterActions}>
            <Button size="sm" variant="secondary" onClick={handleRefreshAll}>
              {isAm ? 'መረጃ አድስ' : 'Refresh Ledger'}
            </Button>
          </div>
        </div>

        <div className={styles.scopeBanner} role="note" aria-label="Posting fee scope policy">
          <span className={styles.scopeIconBox} aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
              <path
                d="M10 2.5L16.5 5V9.8C16.5 13.9 13.7 16.8 10 17.8C6.3 16.8 3.5 13.9 3.5 9.8V5L10 2.5Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M7.2 10L9.2 12L13 8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <div className={styles.scopeContent}>
            <div className={styles.scopeTitleRow}>
              <p className={styles.scopeTitle}>
                {isAm ? 'የLENNY የገበያ መመሪያ' : 'LENNY Marketplace Policy Note'}
              </p>
              <Badge tone="brand">JOB POSTING FEES ONLY</Badge>
            </div>
            <p className={styles.scopeCopy}>
              {isAm
                ? 'ይህ መቆጣጠሪያ የክፍት ስራ ማስታወቂያ ክፍያዎችን ብቻ ይከታተላል። ቀጥታ 1-ለ-1 ግብዣዎች ከክፍያ ነጻ ናቸው፤ የአገልግሎት ዋጋ ግን ከመድረኩ ውጭ ይፈጸማል።'
                : 'This console tracks upfront open Job Posting Fees only. Direct 1-on-1 provider invitations require no posting fee, and customer-to-provider service pricing is settled independently upon verified completion outside the platform.'}
            </p>
          </div>
        </div>
      </Card>

      <ProblemAlert error={metricsError} fallbackTitle="Unable to load posting fee metrics" />

      {metricsLoading ? (
        <div className={styles.kpiGrid3} aria-label="Loading posting fee metrics">
          <Skeleton height="148px" radius="lg" label="Loading posting fee metrics" />
          <Skeleton height="148px" radius="lg" />
          <Skeleton height="148px" radius="lg" />
        </div>
      ) : metrics ? (
        <section
          className={postingFeeEntries.length >= 4 ? styles.kpiGrid4 : styles.kpiGrid3}
          aria-label="Posting fee transaction counts"
        >
          {postingFeeEntries.map((entry) => {
            const iconKind = getFeeCardIconKind(entry.key);
            const sharePct =
              totalPostingFeeCount > 0
                ? Math.round((entry.count / totalPostingFeeCount) * 100)
                : 0;

            return (
              <Card
                key={entry.key}
                padding="md"
                className={`${styles.kpiCard} ${
                  entry.key === 'PENDING' && entry.count > 0 ? styles.kpiCardWarm : ''
                }`.trim()}
              >
                <div>
                  <div className={styles.kpiTop}>
                    <p className={styles.kpiLabel}>{entry.label}</p>
                    <span
                      className={`${styles.kpiIconBox} ${
                        iconKind === 'success'
                          ? styles.kpiIconSuccess
                          : iconKind === 'warning'
                            ? styles.kpiIconBoxWarm
                            : iconKind === 'danger'
                              ? styles.kpiIconDanger
                              : ''
                      }`.trim()}
                      aria-hidden="true"
                    >
                      <PostingFeeStatusIcon kind={iconKind} />
                    </span>
                  </div>
                  <p className={styles.kpiValue}>{entry.count.toLocaleString('en-US')}</p>
                </div>
                <div className={styles.breakdownRow}>
                  <span>Status Key: {entry.key}</span>
                  <span className={styles.breakdownValue}>{sharePct}%</span>
                </div>
              </Card>
            );
          })}
        </section>
      ) : null}

      <div className={styles.split8_4}>
        <Card padding="md">
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>
                {isAm ? 'የማስታወቂያ ክፍያ የኦዲት ክስተቶች' : 'Posting Fee Audit Events'}
              </h2>
              <p className={styles.sectionSubtitle}>
                {isAm
                  ? 'ከ /admin/audit-events የተገኙ አዳዲስ የክፍያ እና የሕትመት ክስተቶች።'
                  : 'Newest-first activity records from /admin/audit-events filtered by event type or actor UUID.'}
              </p>
            </div>
            {metrics ? (
              <Badge tone="neutral">
                {totalPostingFeeCount.toLocaleString('en-US')} Total Counted
              </Badge>
            ) : null}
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
                  placeholder="e.g. POSTING_FEE_PAID"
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
                  placeholder="Actor UUID (optional)"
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

            <div className={styles.quickChipRow} role="group" aria-label="Posting fee event presets">
              {POSTING_FEE_EVENT_PRESETS.map((preset) => {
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
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-2)',
                marginTop: 'var(--space-4)',
              }}
            >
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
                      <th scope="col">Occurred At (EAT)</th>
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
                title="No posting fee audit events match"
                description="Reset or adjust the Event Type or Actor Account ID filter to inspect earlier records."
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

        <aside className={styles.splitInspectorSticky} aria-label="Posting fee event inspector">
          <Card padding="md">
            <div className={styles.inspectorHeader}>
              <div>
                <h2 className={styles.inspectorTitle}>Audit Event Record</h2>
                <p className={styles.sectionSubtitle}>
                  Verified ledger metadata for selected posting fee activity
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
                  <div className={`${styles.metaItem} ${styles.metaItemWide}`}>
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
                  Audit records expose platform identifiers and timestamps only. Raw payment provider artifacts and private request notes are omitted by design.
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 'var(--space-4)' }}>
                <EmptyState
                  title="Select an event row"
                  description="Choose any record from the ledger table to inspect its subject and actor identifiers."
                />
              </div>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
