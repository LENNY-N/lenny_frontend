import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import type {
  AccountStatus,
  AdminAccountResponse,
  AdminActivityEvent,
  AdminDashboardMetrics,
} from '@/api/types';
import { useAdminShell } from '@/app/shells/AdminShell';
import { Badge, Button, Card, EmptyState, ProblemAlert, Skeleton } from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import {
  formatEatDateTime,
  getAdminDashboard,
  getStatusBadgeTone,
  humanizeEnumLabel,
  listAdminAuditEvents,
  listAdminVerifications,
  updateAdminAccountStatus,
} from './adminService';
import styles from './AdminConsole.module.css';

interface AccountReferenceRow {
  accountId: string;
  roleHint: string;
  latestSummary: string;
  observedAt: string;
  statusHint?: string;
}

/**
 * Admin Accounts & Status Operations (`/admin/users`)
 * matching Figma `2130:10375` and `docs/screens/admin/admin-users-accounts.md`.
 */
export function AdminUsersAccountsPage() {
  const [searchParams] = useSearchParams();
  const initialQueryAccountId = searchParams.get('accountId')?.trim() ?? '';

  const { httpClient, session } = useAuthSession();
  const { setNavCounts } = useAdminShell();

  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [references, setReferences] = useState<AccountReferenceRow[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState<unknown>(null);

  const [searchFilter, setSearchFilter] = useState('');
  const [targetAccountId, setTargetAccountId] = useState(initialQueryAccountId);
  const [targetStatus, setTargetStatus] = useState<AccountStatus>('SUSPENDED');
  const [confirmedSessionRevocation, setConfirmedSessionRevocation] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [updatedAccount, setUpdatedAccount] = useState<AdminAccountResponse | null>(null);

  const [actorEvents, setActorEvents] = useState<AdminActivityEvent[]>([]);
  const [actorEventsLoading, setActorEventsLoading] = useState(false);
  const [actorEventsError, setActorEventsError] = useState<unknown>(null);

  const searchInputId = useId();
  const targetAccountInputId = useId();
  const statusSelectId = useId();

  useEffect(() => {
    const controller = new AbortController();
    setDirectoryLoading(true);
    setDirectoryError(null);

    Promise.all([
      getAdminDashboard(httpClient, controller.signal),
      listAdminVerifications(httpClient, { page: 0, size: 20 }, controller.signal),
      listAdminAuditEvents(httpClient, { page: 0, size: 20 }, controller.signal),
    ])
      .then(([dash, verifPage, auditPage]) => {
        setMetrics(dash);
        setNavCounts({
          pendingVerifications: dash.verificationCounts.PENDING ?? 0,
          activeJobs:
            (dash.requestCounts.OPEN ?? 0) +
            (dash.bookingCounts.CONFIRMED ?? 0) +
            (dash.bookingCounts.IN_PROGRESS ?? 0),
          openModeration: (dash.openReports ?? 0) + (dash.openSupportCases ?? 0),
        });

        const byAccountId = new Map<string, AccountReferenceRow>();
        for (const v of verifPage.items) {
          byAccountId.set(v.subjectUserId, {
            accountId: v.subjectUserId,
            roleHint: v.subjectType,
            latestSummary: `Verification ${v.status}`,
            observedAt: v.updatedAt,
            statusHint: v.status,
          });
        }
        for (const evt of auditPage.items) {
          if (evt.actorAccountId && !byAccountId.has(evt.actorAccountId)) {
            byAccountId.set(evt.actorAccountId, {
              accountId: evt.actorAccountId,
              roleHint: evt.subjectType,
              latestSummary: humanizeEnumLabel(evt.eventType),
              observedAt: evt.occurredAt,
            });
          }
          if (evt.subjectType === 'ACCOUNT' && !byAccountId.has(evt.subjectId)) {
            byAccountId.set(evt.subjectId, {
              accountId: evt.subjectId,
              roleHint: 'ACCOUNT',
              latestSummary: humanizeEnumLabel(evt.eventType),
              observedAt: evt.occurredAt,
            });
          }
        }

        setReferences(Array.from(byAccountId.values()));
        setDirectoryLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setDirectoryError(err);
        setDirectoryLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [httpClient, setNavCounts]);

  const loadActorAuditHistory = useCallback(
    (accountId: string, signal?: AbortSignal) => {
      const trimmed = accountId.trim();
      if (!trimmed) {
        setActorEvents([]);
        setActorEventsError(null);
        return;
      }

      setActorEventsLoading(true);
      setActorEventsError(null);

      listAdminAuditEvents(httpClient, { actorId: trimmed, page: 0, size: 20 }, signal)
        .then((res) => {
          setActorEvents(res.items);
          setActorEventsLoading(false);
        })
        .catch((err: unknown) => {
          if (signal?.aborted) return;
          setActorEventsError(err);
          setActorEventsLoading(false);
        });
    },
    [httpClient],
  );

  useEffect(() => {
    if (!initialQueryAccountId) return undefined;
    const controller = new AbortController();
    loadActorAuditHistory(initialQueryAccountId, controller.signal);
    return () => {
      controller.abort();
    };
  }, [initialQueryAccountId, loadActorAuditHistory]);

  const handleSelectAccount = (accountId: string) => {
    setTargetAccountId(accountId);
    setSubmitError(null);
    setUpdatedAccount(null);
    setConfirmedSessionRevocation(false);
    loadActorAuditHistory(accountId);
  };

  const trimmedTargetId = targetAccountId.trim();
  const isSelfAccount = Boolean(session.user?.id && trimmedTargetId === session.user.id);

  const filteredReferences = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return references;
    return references.filter(
      (row) =>
        row.accountId.toLowerCase().includes(q) ||
        row.roleHint.toLowerCase().includes(q) ||
        row.latestSummary.toLowerCase().includes(q),
    );
  }, [references, searchFilter]);

  const handleStatusSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trimmedTargetId || isSelfAccount || !confirmedSessionRevocation) {
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const result = await updateAdminAccountStatus(httpClient, trimmedTargetId, {
        status: targetStatus,
      });
      setUpdatedAccount(result);
      setConfirmedSessionRevocation(false);
      setSubmitting(false);

      setReferences((prev) => {
        const existingIndex = prev.findIndex((r) => r.accountId === result.id);
        const nextRow: AccountReferenceRow = {
          accountId: result.id,
          roleHint: result.roles.join(', '),
          latestSummary: `Account ${result.status}`,
          observedAt: result.updatedAt,
          statusHint: result.status,
        };
        if (existingIndex >= 0) {
          return prev.map((row, idx) => (idx === existingIndex ? nextRow : row));
        }
        return [nextRow, ...prev];
      });

      loadActorAuditHistory(trimmedTargetId);
    } catch (err: unknown) {
      setSubmitError(err);
      setSubmitting(false);
    }
  };

  const totalAccounts = metrics ? metrics.totalCustomers + metrics.totalProviders : 0;

  return (
    <div className={styles.pageStack}>
      <Card padding="md" className={styles.contextCard}>
        <div className={styles.contextTopRow}>
          <div className={styles.headingBlock}>
            <h1 className={styles.pageTitle}>Accounts &amp; Status Operations</h1>
            <p className={styles.pageSubtitle}>
              Inspect account references from verification and audit records and enforce lifecycle status changes.
            </p>
          </div>
          <Badge tone="info">Identity Lifecycle Control</Badge>
        </div>
      </Card>

      <ProblemAlert error={directoryError} fallbackTitle="Unable to load account metrics" />

      {directoryLoading ? (
        <div className={styles.kpiGrid3}>
          <Skeleton height="128px" radius="lg" label="Loading account counts" />
          <Skeleton height="128px" radius="lg" />
          <Skeleton height="128px" radius="lg" />
        </div>
      ) : metrics ? (
        <section className={styles.kpiGrid3} aria-label="Account population totals">
          <Card padding="md" className={styles.kpiCard}>
            <div>
              <p className={styles.kpiLabel}>Total Accounts</p>
              <p className={styles.kpiValue}>{totalAccounts.toLocaleString('en-US')}</p>
            </div>
            <p className={styles.sectionSubtitle}>Combined registered customer and provider accounts</p>
          </Card>

          <Card padding="md" className={styles.kpiCard}>
            <div>
              <p className={styles.kpiLabel}>Customers</p>
              <p className={styles.kpiValue}>{metrics.totalCustomers.toLocaleString('en-US')}</p>
            </div>
            <p className={styles.sectionSubtitle}>Registered residential requester accounts</p>
          </Card>

          <Card padding="md" className={styles.kpiCard}>
            <div>
              <p className={styles.kpiLabel}>Service Providers</p>
              <p className={styles.kpiValue}>{metrics.totalProviders.toLocaleString('en-US')}</p>
            </div>
            <p className={styles.sectionSubtitle}>Registered skilled trade accounts</p>
          </Card>
        </section>
      ) : null}

      <div className={styles.split8_4}>
        <Card padding="md">
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Known Account References</h2>
              <p className={styles.sectionSubtitle}>
                Aggregated from administrative verifications and platform audit events.
              </p>
            </div>
          </div>

          <div className={styles.filterToolbar} style={{ marginBottom: 'var(--space-4)' }}>
            <div className={styles.filterField}>
              <label htmlFor={searchInputId} className={styles.fieldLabel}>
                Filter Account References
              </label>
              <input
                id={searchInputId}
                type="text"
                className={styles.input}
                placeholder="Search by Account UUID, role, or verification status..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
              />
            </div>
          </div>

          {directoryLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              <Skeleton height="44px" />
              <Skeleton height="44px" />
            </div>
          ) : filteredReferences.length > 0 ? (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Account ID</th>
                    <th scope="col">Role / Context</th>
                    <th scope="col">Latest Activity</th>
                    <th scope="col">Observed (EAT)</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReferences.map((row) => {
                    const isSelected = row.accountId === trimmedTargetId;
                    return (
                      <tr
                        key={row.accountId}
                        className={`${styles.tableRowSelectable} ${
                          isSelected ? styles.tableRowSelected : ''
                        }`.trim()}
                      >
                        <td className={styles.monoId}>{row.accountId}</td>
                        <td>
                          <Badge tone="info">{row.roleHint}</Badge>
                        </td>
                        <td>
                          {row.statusHint ? (
                            <Badge tone={getStatusBadgeTone(row.statusHint)}>{row.latestSummary}</Badge>
                          ) : (
                            <span>{row.latestSummary}</span>
                          )}
                        </td>
                        <td className="lenny-tabular-nums">{formatEatDateTime(row.observedAt)}</td>
                        <td>
                          <Button
                            size="sm"
                            variant={isSelected ? 'primary' : 'secondary'}
                            aria-label={`Inspect ${row.accountId}`}
                            onClick={() => handleSelectAccount(row.accountId)}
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
          ) : (
            <EmptyState
              title="No matching account references"
              description="Enter any account UUID directly in the status panel on the right to inspect audit history and manage status."
            />
          )}
        </Card>

        <aside className={styles.splitInspectorSticky} aria-label="Account status management">
          <Card padding="md">
            <div className={styles.inspectorHeader}>
              <div>
                <h2 className={styles.inspectorTitle}>Account Status Operations</h2>
                <p className={styles.sectionSubtitle}>
                  Direct UUID lookup &amp; status transition
                </p>
              </div>
            </div>

            <form
              className={styles.formStack}
              style={{ marginTop: 'var(--space-4)' }}
              onSubmit={(e) => void handleStatusSubmit(e)}
            >
              <div className={styles.formStack}>
                <label htmlFor={targetAccountInputId} className={styles.fieldLabel}>
                  Target Account ID
                </label>
                <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                  <input
                    id={targetAccountInputId}
                    type="text"
                    className={styles.input}
                    placeholder="Enter account UUID"
                    value={targetAccountId}
                    onChange={(e) => {
                      setTargetAccountId(e.target.value);
                      setSubmitError(null);
                    }}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    disabled={!trimmedTargetId}
                    onClick={() => loadActorAuditHistory(trimmedTargetId)}
                  >
                    Lookup
                  </Button>
                </div>
              </div>

              {isSelfAccount ? (
                <div role="alert" className={styles.dangerNotice}>
                  You cannot change the status of your own administrator account.
                </div>
              ) : null}

              <div className={styles.formStack}>
                <label htmlFor={statusSelectId} className={styles.fieldLabel}>
                  Target Account Status
                </label>
                <select
                  id={statusSelectId}
                  className={styles.select}
                  value={targetStatus}
                  disabled={isSelfAccount || submitting}
                  onChange={(e) => setTargetStatus(e.target.value as AccountStatus)}
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                  <option value="DEACTIVATED">DEACTIVATED</option>
                </select>
              </div>

              <label className={styles.checkboxRow}>
                <input
                  type="checkbox"
                  checked={confirmedSessionRevocation}
                  disabled={isSelfAccount || submitting}
                  onChange={(e) => setConfirmedSessionRevocation(e.target.checked)}
                />
                <span>
                  I confirm this status change will revoke active sessions and invalidate access tokens immediately.
                </span>
              </label>

              <ProblemAlert error={submitError} fallbackTitle="Unable to update account status" />

              <Button
                type="submit"
                variant="primary"
                fullWidth
                isLoading={submitting}
                disabled={
                  !trimmedTargetId || isSelfAccount || !confirmedSessionRevocation || submitting
                }
              >
                Update Account Status
              </Button>
            </form>

            {updatedAccount ? (
              <div
                data-testid="account-status-result"
                className={styles.timelineItem}
                style={{ marginTop: 'var(--space-4)' }}
              >
                <div className={styles.timelineTop}>
                  <span style={{ fontWeight: 700, fontSize: 'var(--text-caption-size)' }}>
                    Updated Account State
                  </span>
                  <Badge tone={getStatusBadgeTone(updatedAccount.status)}>
                    {updatedAccount.status}
                  </Badge>
                </div>
                <div className={styles.monoId}>{updatedAccount.id}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-1)' }}>
                  {updatedAccount.roles.map((role) => (
                    <Badge key={role} tone="info">
                      {role}
                    </Badge>
                  ))}
                </div>
                <span style={{ fontSize: 'var(--text-eyebrow-size)', color: 'var(--color-text-muted)' }}>
                  Updated {formatEatDateTime(updatedAccount.updatedAt)}
                </span>
              </div>
            ) : null}

            <div style={{ marginTop: 'var(--space-5)' }}>
              <h3 style={{ fontSize: 'var(--text-body-size)', fontWeight: 700, marginBottom: 'var(--space-2)' }}>
                Actor Audit History
              </h3>

              <ProblemAlert error={actorEventsError} fallbackTitle="Unable to load actor audit history" />

              {actorEventsLoading ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  <Skeleton height="48px" />
                  <Skeleton height="48px" />
                </div>
              ) : actorEvents.length > 0 ? (
                <div className={styles.timelineList}>
                  {actorEvents.map((evt) => (
                    <div key={evt.id} className={styles.timelineItem}>
                      <div className={styles.timelineTop}>
                        <Badge tone={getStatusBadgeTone(evt.eventType)}>{evt.eventType}</Badge>
                        <span style={{ fontSize: 'var(--text-eyebrow-size)', color: 'var(--color-text-muted)' }}>
                          {formatEatDateTime(evt.occurredAt)}
                        </span>
                      </div>
                      <div className={styles.monoId}>{evt.id}</div>
                      <div style={{ fontSize: 'var(--text-caption-size)', color: 'var(--color-text-secondary)' }}>
                        {evt.subjectType}: <span className={styles.monoId}>{evt.subjectId}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: 'var(--text-caption-size)', color: 'var(--color-text-muted)' }}>
                  {trimmedTargetId
                    ? 'No actor audit events returned for this account ID.'
                    : 'Select a row or enter an account UUID to load its audit trail.'}
                </p>
              )}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
