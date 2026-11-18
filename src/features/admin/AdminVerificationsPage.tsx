import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { fetchProtectedMediaBlobUrl, type ProtectedMediaHandle } from '@/api/mediaLoader';
import type {
  AdminVerificationSubjectType,
  PageResponse,
  VerificationDecisionRequest,
  VerificationResponse,
  VerificationStatus,
  VerificationSummaryResponse,
} from '@/api/types';
import { Badge, Button, Card, EmptyState, ProblemAlert, Skeleton } from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import {
  formatEatDateTime,
  formatFileSize,
  getAdminVerificationDetail,
  getStatusBadgeTone,
  listAdminVerifications,
  submitAdminVerificationDecision,
} from './adminService';
import styles from './AdminConsole.module.css';

type SubjectFilter = 'ALL' | AdminVerificationSubjectType;
type StatusFilter = 'ALL' | VerificationStatus;

interface EvidencePreviewState {
  loading: boolean;
  handle: ProtectedMediaHandle | null;
  error: unknown;
}

/**
 * Admin Verification Review Queue (`/admin/verifications`, `/admin/verifications/:verificationId`)
 * matching Figma `2130:9194` and `docs/screens/admin/admin-verifications.md`.
 */
export function AdminVerificationsPage() {
  const { verificationId } = useParams<{ verificationId?: string }>();
  const navigate = useNavigate();
  const { httpClient, sessionStore } = useAuthSession();

  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('PENDING');
  const [page, setPage] = useState(0);

  const [queuePage, setQueuePage] = useState<PageResponse<VerificationSummaryResponse> | null>(null);
  const [queueLoading, setQueueLoading] = useState(true);
  const [queueError, setQueueError] = useState<unknown>(null);

  const [detail, setDetail] = useState<VerificationResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<unknown>(null);

  const [evidencePreviews, setEvidencePreviews] = useState<Record<string, EvidencePreviewState>>({});
  const previewHandlesRef = useRef<Map<string, ProtectedMediaHandle>>(new Map());

  const [decisionChoice, setDecisionChoice] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [decisionReason, setDecisionReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [decisionSubmitting, setDecisionSubmitting] = useState(false);
  const [decisionError, setDecisionError] = useState<unknown>(null);

  const reasonFieldId = useId();

  const revokeAllEvidencePreviews = useCallback(() => {
    for (const handle of previewHandlesRef.current.values()) {
      handle.revoke();
    }
    previewHandlesRef.current.clear();
  }, []);

  const fetchQueue = useCallback(
    (signal?: AbortSignal) => {
      setQueueLoading(true);
      setQueueError(null);

      listAdminVerifications(
        httpClient,
        {
          subjectType: subjectFilter === 'ALL' ? undefined : subjectFilter,
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          page,
          size: 20,
        },
        signal,
      )
        .then((data) => {
          setQueuePage(data);
          setQueueLoading(false);
        })
        .catch((err: unknown) => {
          if (signal?.aborted) return;
          setQueueError(err);
          setQueueLoading(false);
        });
    },
    [httpClient, page, statusFilter, subjectFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchQueue(controller.signal);
    return () => {
      controller.abort();
    };
  }, [fetchQueue]);

  useEffect(() => {
    revokeAllEvidencePreviews();
    setEvidencePreviews({});
    setDecisionChoice('APPROVED');
    setDecisionReason('');
    setValidationError(null);
    setDecisionError(null);

    if (!verificationId) {
      setDetail(null);
      setDetailLoading(false);
      setDetailError(null);
      return undefined;
    }

    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError(null);

    getAdminVerificationDetail(httpClient, verificationId, controller.signal)
      .then((res) => {
        setDetail(res);
        setDetailLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setDetail(null);
        setDetailError(err);
        setDetailLoading(false);
      });

    return () => {
      controller.abort();
      revokeAllEvidencePreviews();
    };
  }, [httpClient, revokeAllEvidencePreviews, verificationId]);

  const handlePreviewEvidence = async (evidenceId: string, downloadPath: string) => {
    const existingHandle = previewHandlesRef.current.get(evidenceId);
    if (existingHandle) {
      return;
    }

    setEvidencePreviews((prev) => ({
      ...prev,
      [evidenceId]: { loading: true, handle: null, error: null },
    }));

    try {
      const handle = await fetchProtectedMediaBlobUrl(
        downloadPath,
        () => sessionStore.getSnapshot().accessToken,
      );
      previewHandlesRef.current.set(evidenceId, handle);
      setEvidencePreviews((prev) => ({
        ...prev,
        [evidenceId]: { loading: false, handle, error: null },
      }));
    } catch (err: unknown) {
      setEvidencePreviews((prev) => ({
        ...prev,
        [evidenceId]: { loading: false, handle: null, error: err },
      }));
    }
  };

  const canSubmitDecision =
    detail !== null && detail.status === 'PENDING' && detail.submittedAt !== null;

  const handleDecisionSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!detail || !canSubmitDecision) return;

    const trimmedReason = decisionReason.trim();
    if (trimmedReason.length < 3) {
      setValidationError('Decision reason must be at least 3 characters.');
      return;
    }
    if (trimmedReason.length > 2000) {
      setValidationError('Decision reason must not exceed 2000 characters.');
      return;
    }

    setValidationError(null);
    setDecisionError(null);
    setDecisionSubmitting(true);

    const payload: VerificationDecisionRequest = {
      decision: decisionChoice,
      reason: trimmedReason,
    };

    try {
      const updated = await submitAdminVerificationDecision(httpClient, detail.id, payload);
      setDetail(updated);
      setDecisionReason('');
      setDecisionSubmitting(false);
      fetchQueue();
    } catch (err: unknown) {
      setDecisionError(err);
      setDecisionSubmitting(false);
    }
  };

  return (
    <div className={styles.pageStack}>
      <Card padding="md" className={styles.contextCard}>
        <div className={styles.headingBlock}>
          <h1 className={styles.pageTitle}>Verification Review Queue</h1>
          <p className={styles.pageSubtitle}>
            Inspect submitted provider and customer verification evidence and record append-only compliance decisions.
          </p>
        </div>

        <div className={styles.complianceNotice}>
          Verification reflects platform administrative review of submitted documents and information only; it provides no external registry lookup, background screening, or service guarantee.
        </div>

        <div className={styles.segmentedBar}>
          <div className={styles.segmentedGroup} role="group" aria-label="Subject type filter">
            {(
              [
                { value: 'ALL', label: 'All' },
                { value: 'PROVIDER', label: 'Providers' },
                { value: 'CUSTOMER', label: 'Customers' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={subjectFilter === opt.value}
                className={`${styles.segmentedBtn} ${
                  subjectFilter === opt.value ? styles.segmentedBtnActive : ''
                }`.trim()}
                onClick={() => {
                  setSubjectFilter(opt.value);
                  setPage(0);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className={styles.segmentedGroup} role="group" aria-label="Verification status filter">
            {(
              [
                { value: 'PENDING', label: 'Pending Review' },
                { value: 'APPROVED', label: 'Approved' },
                { value: 'REJECTED', label: 'Rejected' },
                { value: 'ALL', label: 'All Statuses' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={statusFilter === opt.value}
                className={`${styles.segmentedBtn} ${
                  statusFilter === opt.value ? styles.segmentedBtnActive : ''
                }`.trim()}
                onClick={() => {
                  setStatusFilter(opt.value);
                  setPage(0);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <div className={styles.split7_5}>
        <Card padding="md">
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Queue Submissions</h2>
              <p className={styles.sectionSubtitle}>
                {queuePage ? `${queuePage.totalItems} matching verification records` : 'Loading queue…'}
              </p>
            </div>
          </div>

          <ProblemAlert error={queueError} fallbackTitle="Unable to load verification queue" />

          {queueLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              <Skeleton height="48px" />
              <Skeleton height="48px" />
              <Skeleton height="48px" />
            </div>
          ) : queuePage && queuePage.items.length > 0 ? (
            <>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Subject User</th>
                      <th scope="col">Type</th>
                      <th scope="col">Status</th>
                      <th scope="col">Submitted</th>
                      <th scope="col">Updated</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {queuePage.items.map((row) => {
                      const isSelected = row.id === verificationId;
                      return (
                        <tr
                          key={row.id}
                          className={`${styles.tableRowSelectable} ${
                            isSelected ? styles.tableRowSelected : ''
                          }`.trim()}
                        >
                          <td>
                            <div className={styles.monoId}>{row.subjectUserId}</div>
                            <div style={{ fontSize: 'var(--text-eyebrow-size)', color: 'var(--color-text-muted)' }}>
                              {row.id}
                            </div>
                          </td>
                          <td>
                            <Badge tone="info">{row.subjectType}</Badge>
                          </td>
                          <td>
                            <Badge tone={getStatusBadgeTone(row.status)}>{row.status}</Badge>
                          </td>
                          <td className="lenny-tabular-nums">
                            {row.submittedAt ? formatEatDateTime(row.submittedAt) : 'Not submitted'}
                          </td>
                          <td className="lenny-tabular-nums">{formatEatDateTime(row.updatedAt)}</td>
                          <td>
                            <Button
                              size="sm"
                              variant={isSelected ? 'primary' : 'secondary'}
                              aria-label={`Review ${row.subjectUserId}`}
                              onClick={() => navigate(`/admin/verifications/${row.id}`)}
                            >
                              Review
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
                  Page {queuePage.page + 1} of {Math.max(1, queuePage.totalPages)} ·{' '}
                  {queuePage.totalItems} total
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
                    disabled={!queuePage.hasNext}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          ) : !queueError ? (
            <EmptyState
              title="No verification records match"
              description="Switch the Subject Type or Status filter to review approved, rejected, or pending submissions."
            />
          ) : null}
        </Card>

        <aside className={styles.splitInspectorSticky} aria-label="Verification detail inspector">
          <Card padding="md">
            <div className={styles.inspectorHeader}>
              <div>
                <h2 className={styles.inspectorTitle}>Verification Inspector</h2>
                <p className={styles.sectionSubtitle}>
                  Protected evidence stream &amp; append-only decision log
                </p>
              </div>
              {detail ? (
                <Badge tone={getStatusBadgeTone(detail.status)}>{detail.status}</Badge>
              ) : null}
            </div>

            <div style={{ marginTop: 'var(--space-3)' }}>
              <ProblemAlert error={detailError} fallbackTitle="Unable to load verification detail" />
            </div>

            {!verificationId && !detailLoading && !detailError ? (
              <div style={{ marginTop: 'var(--space-4)' }}>
                <EmptyState
                  title="Select a queue item"
                  description="Choose any submission from the left queue to inspect uploaded documents and record a decision."
                />
              </div>
            ) : detailLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
                <Skeleton height="72px" />
                <Skeleton height="120px" />
                <Skeleton height="140px" />
              </div>
            ) : detail ? (
              <div className={styles.formStack} style={{ marginTop: 'var(--space-4)' }}>
                <div className={styles.metaGrid}>
                  <div className={styles.metaItem}>
                    <span className={styles.metaKey}>Subject User</span>
                    <span className={`${styles.metaVal} ${styles.monoId}`}>{detail.subjectUserId}</span>
                    <Link
                      to={`/admin/users?accountId=${encodeURIComponent(detail.subjectUserId)}`}
                      className={styles.inlineLink}
                    >
                      Manage Account
                    </Link>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaKey}>Verification ID</span>
                    <span className={`${styles.metaVal} ${styles.monoId}`}>{detail.id}</span>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaKey}>Subject Type</span>
                    <span className={styles.metaVal}>{detail.subjectType}</span>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaKey}>Submitted At (EAT)</span>
                    <span className={styles.metaVal}>
                      {detail.submittedAt ? formatEatDateTime(detail.submittedAt) : 'Unsubmitted'}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 style={{ fontSize: 'var(--text-body-size)', fontWeight: 700, marginBottom: 'var(--space-2)' }}>
                    Submitted Evidence ({detail.submissions.reduce((sum, s) => sum + s.evidence.length, 0)})
                  </h3>
                  {detail.submissions.length === 0 ? (
                    <p style={{ fontSize: 'var(--text-caption-size)', color: 'var(--color-text-muted)' }}>
                      No evidence files have been submitted for this record yet.
                    </p>
                  ) : (
                    <div className={styles.evidenceList}>
                      {detail.submissions.map((submission) =>
                        submission.evidence.map((ev) => {
                          const preview = evidencePreviews[ev.id];
                          const resolvedType = preview?.handle?.contentType ?? ev.contentType;
                          const isImage = resolvedType.startsWith('image/');
                          const isPdf = resolvedType === 'application/pdf';

                          return (
                            <div key={ev.id} className={styles.evidenceCard}>
                              <div className={styles.evidenceTop}>
                                <div>
                                  <div style={{ fontWeight: 700, fontSize: 'var(--text-body-size)' }}>
                                    {ev.originalFilename}
                                  </div>
                                  <div style={{ fontSize: 'var(--text-caption-size)', color: 'var(--color-text-secondary)' }}>
                                    {ev.type} · {ev.identifier} · {formatFileSize(ev.sizeBytes)}
                                  </div>
                                  <div style={{ fontSize: 'var(--text-eyebrow-size)', color: 'var(--color-text-muted)' }}>
                                    Uploaded {formatEatDateTime(ev.uploadedAt)}
                                  </div>
                                </div>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  isLoading={Boolean(preview?.loading)}
                                  onClick={() => void handlePreviewEvidence(ev.id, ev.downloadPath)}
                                >
                                  Preview Evidence
                                </Button>
                              </div>

                              <ProblemAlert
                                error={preview?.error}
                                fallbackTitle="Unable to load protected evidence"
                              />

                              {preview?.handle ? (
                                <div className={styles.evidencePreviewFrame}>
                                  {isImage ? (
                                    <img
                                      src={preview.handle.objectUrl}
                                      alt={ev.originalFilename}
                                      className={styles.evidenceImage}
                                    />
                                  ) : isPdf ? (
                                    <object
                                      data={preview.handle.objectUrl}
                                      type="application/pdf"
                                      aria-label={ev.originalFilename}
                                      className={styles.evidencePdf}
                                    >
                                      <p style={{ fontSize: 'var(--text-caption-size)' }}>
                                        PDF preview ready for download below.
                                      </p>
                                    </object>
                                  ) : null}
                                  <a
                                    href={preview.handle.objectUrl}
                                    download={ev.originalFilename}
                                    className={styles.inlineLink}
                                  >
                                    Download {ev.originalFilename}
                                  </a>
                                </div>
                              ) : null}
                            </div>
                          );
                        }),
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <h3 style={{ fontSize: 'var(--text-body-size)', fontWeight: 700, marginBottom: 'var(--space-2)' }}>
                    Decision History ({detail.decisions.length})
                  </h3>
                  {detail.decisions.length === 0 ? (
                    <p style={{ fontSize: 'var(--text-caption-size)', color: 'var(--color-text-muted)' }}>
                      No compliance decisions recorded yet.
                    </p>
                  ) : (
                    <div className={styles.timelineList}>
                      {detail.decisions.map((item, idx) => (
                        <div key={`${item.decidedAt}-${idx}`} className={styles.timelineItem}>
                          <div className={styles.timelineTop}>
                            <Badge tone={getStatusBadgeTone(item.resultingStatus)}>
                              {item.resultingStatus}
                            </Badge>
                            <span style={{ fontSize: 'var(--text-eyebrow-size)', color: 'var(--color-text-muted)' }}>
                              {formatEatDateTime(item.decidedAt)}
                            </span>
                          </div>
                          <p style={{ fontSize: 'var(--text-caption-size)', margin: 0 }}>
                            {item.reason}
                          </p>
                          {item.reviewerAdminId ? (
                            <span className={styles.monoId} style={{ color: 'var(--color-text-muted)' }}>
                              Reviewer: {item.reviewerAdminId}
                            </span>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <form className={styles.formStack} onSubmit={(e) => void handleDecisionSubmit(e)}>
                  <h3 style={{ fontSize: 'var(--text-body-size)', fontWeight: 700, margin: 0 }}>
                    Issue Compliance Decision
                  </h3>

                  {!canSubmitDecision ? (
                    <div className={styles.warningNotice}>
                      {detail.submittedAt === null
                        ? 'This verification has not been submitted yet. Decisions unlock after the applicant uploads evidence.'
                        : `This verification is currently ${detail.status}. Decisions are final until a rejected applicant submits new evidence.`}
                    </div>
                  ) : null}

                  <div className={styles.decisionChoiceGrid} role="group" aria-label="Decision outcome">
                    <button
                      type="button"
                      disabled={!canSubmitDecision || decisionSubmitting}
                      aria-pressed={decisionChoice === 'APPROVED'}
                      className={`${styles.decisionChoiceBtn} ${
                        decisionChoice === 'APPROVED' ? styles.decisionApproveActive : ''
                      }`.trim()}
                      onClick={() => setDecisionChoice('APPROVED')}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={!canSubmitDecision || decisionSubmitting}
                      aria-pressed={decisionChoice === 'REJECTED'}
                      className={`${styles.decisionChoiceBtn} ${
                        decisionChoice === 'REJECTED' ? styles.decisionRejectActive : ''
                      }`.trim()}
                      onClick={() => setDecisionChoice('REJECTED')}
                    >
                      Reject
                    </button>
                  </div>

                  <div className={styles.formStack}>
                    <label htmlFor={reasonFieldId} className={styles.fieldLabel}>
                      Decision Reason
                    </label>
                    <textarea
                      id={reasonFieldId}
                      className={styles.textarea}
                      disabled={!canSubmitDecision || decisionSubmitting}
                      placeholder="Document the administrative review findings (minimum 3 characters)..."
                      value={decisionReason}
                      onChange={(e) => {
                        setDecisionReason(e.target.value);
                        if (validationError) setValidationError(null);
                      }}
                    />
                    {validationError ? (
                      <p className={styles.fieldError} role="alert">
                        {validationError}
                      </p>
                    ) : null}
                  </div>

                  <ProblemAlert error={decisionError} fallbackTitle="Unable to submit decision" />

                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    isLoading={decisionSubmitting}
                    disabled={!canSubmitDecision || decisionSubmitting}
                  >
                    Confirm Decision
                  </Button>
                </form>
              </div>
            ) : null}
          </Card>
        </aside>
      </div>
    </div>
  );
}
