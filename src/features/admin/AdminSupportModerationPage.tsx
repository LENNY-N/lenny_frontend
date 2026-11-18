import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type {
  AdminFeedbackResponse,
  PageResponse,
  ReportResponse,
  ReportStatus,
  SupportCaseResponse,
  SupportCaseStatus,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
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
  getAdminSupportCaseDetail,
  getStatusBadgeTone,
  humanizeEnumLabel,
  listAdminFeedback,
  listAdminReports,
  listAdminSupportCases,
  moderateAdminFeedback,
  reviewAdminReport,
  reviewAdminSupportCase,
} from './adminService';
import styles from './AdminConsole.module.css';

type ModerationTab = 'cases' | 'reports' | 'feedback';
type CaseStatusFilter = 'ALL' | SupportCaseStatus;
type ReportStatusFilter = 'ALL' | ReportStatus;

const CASE_STATUS_OPTIONS: SupportCaseStatus[] = ['OPEN', 'IN_REVIEW', 'RESOLVED', 'CLOSED'];
const REPORT_STATUS_OPTIONS: ReportStatus[] = ['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'];

function RatingStarIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path d="M10 2.2L12.35 7.05L17.7 7.8L13.82 11.55L14.75 16.88L10 14.35L5.25 16.88L6.18 11.55L2.3 7.8L7.65 7.05L10 2.2Z" />
    </svg>
  );
}

/**
 * Admin Support, Reports & Feedback Moderation (`/admin/support`)
 * matching Figma `2130:11527` and `docs/screens/admin/admin-support-disputes-moderation.md`.
 */
export function AdminSupportModerationPage() {
  const { language } = useLanguage();
  const isAm = language === 'AM';
  const { httpClient } = useAuthSession();

  const [activeTab, setActiveTab] = useState<ModerationTab>('cases');

  // Tab 1: Support & Dispute Cases
  const [caseStatusFilter, setCaseStatusFilter] = useState<CaseStatusFilter>('ALL');
  const [casesPageNum, setCasesPageNum] = useState(0);
  const [casesPage, setCasesPage] = useState<PageResponse<SupportCaseResponse> | null>(null);
  const [casesLoading, setCasesLoading] = useState(true);
  const [casesError, setCasesError] = useState<unknown>(null);

  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [selectedCaseDetail, setSelectedCaseDetail] = useState<SupportCaseResponse | null>(null);
  const [caseDetailLoading, setCaseDetailLoading] = useState(false);
  const [caseDetailError, setCaseDetailError] = useState<unknown>(null);

  const [caseReviewStatus, setCaseReviewStatus] = useState<SupportCaseStatus>('IN_REVIEW');
  const [caseInternalNote, setCaseInternalNote] = useState('');
  const [caseResolutionOutcome, setCaseResolutionOutcome] = useState('');
  const [caseValidationError, setCaseValidationError] = useState<string | null>(null);
  const [caseSubmitting, setCaseSubmitting] = useState(false);
  const [caseSubmitError, setCaseSubmitError] = useState<unknown>(null);
  const [caseSaveNotice, setCaseSaveNotice] = useState<string | null>(null);

  // Tab 2: User Reports Queue
  const [reportStatusFilter, setReportStatusFilter] = useState<ReportStatusFilter>('ALL');
  const [reportsPageNum, setReportsPageNum] = useState(0);
  const [reportsPage, setReportsPage] = useState<PageResponse<ReportResponse> | null>(null);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState<unknown>(null);

  const [selectedReport, setSelectedReport] = useState<ReportResponse | null>(null);
  const [reportReviewStatus, setReportReviewStatus] = useState<ReportStatus>('IN_REVIEW');
  const [reportModerationNote, setReportModerationNote] = useState('');
  const [reportValidationError, setReportValidationError] = useState<string | null>(null);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportSubmitError, setReportSubmitError] = useState<unknown>(null);
  const [reportSaveNotice, setReportSaveNotice] = useState<string | null>(null);

  // Tab 3: Feedback Moderation
  const [feedbackPageNum, setFeedbackPageNum] = useState(0);
  const [feedbackPage, setFeedbackPage] = useState<PageResponse<AdminFeedbackResponse> | null>(
    null,
  );
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState<unknown>(null);

  const [selectedFeedback, setSelectedFeedback] = useState<AdminFeedbackResponse | null>(null);
  const [feedbackReason, setFeedbackReason] = useState('');
  const [feedbackValidationError, setFeedbackValidationError] = useState<string | null>(null);
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackSubmitError, setFeedbackSubmitError] = useState<unknown>(null);
  const [feedbackSaveNotice, setFeedbackSaveNotice] = useState<string | null>(null);

  const caseStatusFieldId = useId();
  const caseNoteFieldId = useId();
  const caseOutcomeFieldId = useId();
  const reportStatusFieldId = useId();
  const reportNoteFieldId = useId();
  const feedbackReasonFieldId = useId();
  const casesTabId = useId();
  const casesPanelId = useId();
  const reportsTabId = useId();
  const reportsPanelId = useId();
  const feedbackTabId = useId();
  const feedbackPanelId = useId();

  // Load Tab 1 Support Cases
  const loadSupportCases = useCallback(
    (signal?: AbortSignal) => {
      setCasesLoading(true);
      setCasesError(null);

      listAdminSupportCases(
        httpClient,
        {
          status: caseStatusFilter === 'ALL' ? undefined : caseStatusFilter,
          page: casesPageNum,
          size: 20,
        },
        signal,
      )
        .then((res) => {
          setCasesPage(res);
          setCasesLoading(false);
        })
        .catch((err: unknown) => {
          if (signal?.aborted) return;
          setCasesError(err);
          setCasesLoading(false);
        });
    },
    [caseStatusFilter, casesPageNum, httpClient],
  );

  useEffect(() => {
    if (activeTab !== 'cases') return undefined;
    const controller = new AbortController();
    loadSupportCases(controller.signal);
    return () => {
      controller.abort();
    };
  }, [activeTab, loadSupportCases]);

  // Load Tab 2 User Reports
  const loadReports = useCallback(
    (signal?: AbortSignal) => {
      setReportsLoading(true);
      setReportsError(null);

      listAdminReports(
        httpClient,
        {
          status: reportStatusFilter === 'ALL' ? undefined : reportStatusFilter,
          page: reportsPageNum,
          size: 20,
        },
        signal,
      )
        .then((res) => {
          setReportsPage(res);
          setReportsLoading(false);
          setSelectedReport((prev) => {
            if (prev) {
              const refreshed = res.items.find((item) => item.id === prev.id);
              if (refreshed) return refreshed;
            }
            return null;
          });
        })
        .catch((err: unknown) => {
          if (signal?.aborted) return;
          setReportsError(err);
          setReportsLoading(false);
        });
    },
    [httpClient, reportStatusFilter, reportsPageNum],
  );

  useEffect(() => {
    if (activeTab !== 'reports') return undefined;
    const controller = new AbortController();
    loadReports(controller.signal);
    return () => {
      controller.abort();
    };
  }, [activeTab, loadReports]);

  // Load Tab 3 Feedback
  const loadFeedback = useCallback(
    (signal?: AbortSignal) => {
      setFeedbackLoading(true);
      setFeedbackError(null);

      listAdminFeedback(httpClient, { page: feedbackPageNum, size: 20 }, signal)
        .then((res) => {
          setFeedbackPage(res);
          setFeedbackLoading(false);
          setSelectedFeedback((prev) => {
            if (prev) {
              const refreshed = res.items.find((item) => item.id === prev.id);
              if (refreshed) return refreshed;
            }
            return null;
          });
        })
        .catch((err: unknown) => {
          if (signal?.aborted) return;
          setFeedbackError(err);
          setFeedbackLoading(false);
        });
    },
    [feedbackPageNum, httpClient],
  );

  useEffect(() => {
    if (activeTab !== 'feedback') return undefined;
    const controller = new AbortController();
    loadFeedback(controller.signal);
    return () => {
      controller.abort();
    };
  }, [activeTab, loadFeedback]);

  const handleSelectSupportCase = async (caseId: string) => {
    setSelectedCaseId(caseId);
    setCaseDetailLoading(true);
    setCaseDetailError(null);
    setCaseSubmitError(null);
    setCaseValidationError(null);
    setCaseSaveNotice(null);

    try {
      const detail = await getAdminSupportCaseDetail(httpClient, caseId);
      setSelectedCaseDetail(detail);
      setCaseReviewStatus(detail.status);
      setCaseInternalNote(detail.internalNote ?? '');
      setCaseResolutionOutcome(detail.resolutionOutcome ?? '');
      setCaseDetailLoading(false);
    } catch (err: unknown) {
      setSelectedCaseDetail(null);
      setCaseDetailError(err);
      setCaseDetailLoading(false);
    }
  };

  const handleCaseReviewSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedCaseDetail || caseSubmitting) return;

    const trimmedNote = caseInternalNote.trim();
    const trimmedOutcome = caseResolutionOutcome.trim();

    if (trimmedNote.length > 2000) {
      setCaseValidationError('Internal admin note must not exceed 2000 characters.');
      return;
    }
    if (trimmedOutcome.length > 1000) {
      setCaseValidationError('Resolution outcome must not exceed 1000 characters.');
      return;
    }

    setCaseValidationError(null);
    setCaseSubmitError(null);
    setCaseSaveNotice(null);
    setCaseSubmitting(true);

    try {
      const updated = await reviewAdminSupportCase(httpClient, selectedCaseDetail.id, {
        status: caseReviewStatus,
        internalNote: trimmedNote || null,
        resolutionOutcome: trimmedOutcome || null,
      });
      setSelectedCaseDetail(updated);
      setCaseReviewStatus(updated.status);
      setCaseInternalNote(updated.internalNote ?? '');
      setCaseResolutionOutcome(updated.resolutionOutcome ?? '');
      setCasesPage((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((item) => (item.id === updated.id ? updated : item)),
            }
          : prev,
      );
      setCaseSaveNotice(`Support case updated to ${updated.status}.`);
      setCaseSubmitting(false);
    } catch (err: unknown) {
      setCaseSubmitError(err);
      setCaseSubmitting(false);
    }
  };

  const handleSelectReport = (report: ReportResponse) => {
    setSelectedReport(report);
    setReportReviewStatus(report.status);
    setReportModerationNote(report.moderationNote ?? '');
    setReportValidationError(null);
    setReportSubmitError(null);
    setReportSaveNotice(null);
  };

  const handleReportReviewSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedReport || reportSubmitting) return;

    const trimmedNote = reportModerationNote.trim();
    if (trimmedNote.length > 1000) {
      setReportValidationError('Moderation note must not exceed 1000 characters.');
      return;
    }

    setReportValidationError(null);
    setReportSubmitError(null);
    setReportSaveNotice(null);
    setReportSubmitting(true);

    try {
      const updated = await reviewAdminReport(httpClient, selectedReport.id, {
        status: reportReviewStatus,
        moderationNote: trimmedNote || null,
      });
      setSelectedReport(updated);
      setReportReviewStatus(updated.status);
      setReportModerationNote(updated.moderationNote ?? '');
      setReportsPage((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((item) => (item.id === updated.id ? updated : item)),
            }
          : prev,
      );
      setReportSaveNotice(`Report updated to ${updated.status}.`);
      setReportSubmitting(false);
    } catch (err: unknown) {
      setReportSubmitError(err);
      setReportSubmitting(false);
    }
  };

  const handleSelectFeedback = (feedback: AdminFeedbackResponse) => {
    setSelectedFeedback(feedback);
    setFeedbackReason(feedback.moderationReason ?? '');
    setFeedbackValidationError(null);
    setFeedbackSubmitError(null);
    setFeedbackSaveNotice(null);
  };

  const handleModerateFeedback = async (nextVisible: boolean) => {
    if (!selectedFeedback || feedbackSubmitting) return;

    const trimmedReason = feedbackReason.trim();
    if (trimmedReason.length > 1000) {
      setFeedbackValidationError('Moderation reason must not exceed 1000 characters.');
      return;
    }

    setFeedbackValidationError(null);
    setFeedbackSubmitError(null);
    setFeedbackSaveNotice(null);
    setFeedbackSubmitting(true);

    try {
      const updated = await moderateAdminFeedback(httpClient, selectedFeedback.id, {
        visible: nextVisible,
        reason: trimmedReason || null,
      });
      setSelectedFeedback(updated);
      setFeedbackReason('');
      setFeedbackPage((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((item) => (item.id === updated.id ? updated : item)),
            }
          : prev,
      );
      setFeedbackSaveNotice(
        updated.visible
          ? 'Feedback restored to public provider ratings.'
          : 'Feedback hidden from public views while preserving evidence.',
      );
      setFeedbackSubmitting(false);
    } catch (err: unknown) {
      setFeedbackSubmitError(err);
      setFeedbackSubmitting(false);
    }
  };

  return (
    <div className={styles.pageStack}>
      <Card padding="md" className={styles.contextCard}>
        <div className={styles.contextTopRow}>
          <div className={styles.headingBlock}>
            <h1 className={styles.pageTitle}>
              {isAm
                ? 'ድጋፍ፣ ሪፖርቶች እና የግምገማ ክትትል'
                : 'Support, Reports & Feedback Moderation'}
            </h1>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'የድጋፍ ጉዳዮችን፣ የተጠቃሚ ሪፖርቶችን እና የህዝብ ግብረ-መልስ ታይነትን በአንድ ቦታ ያስተዳድሩ።'
                : 'Review customer and provider support cases, moderate user reports, and control public feedback visibility.'}
            </p>
          </div>
          <Badge tone="info">Addis Ababa Operations Queue</Badge>
        </div>

        <div
          className={styles.tabBar}
          role="tablist"
          aria-label="Moderation and support queues"
        >
          <button
            id={casesTabId}
            type="button"
            role="tab"
            aria-selected={activeTab === 'cases'}
            aria-controls={casesPanelId}
            className={`${styles.tabBtn} ${activeTab === 'cases' ? styles.tabBtnActive : ''}`.trim()}
            onClick={() => setActiveTab('cases')}
          >
            {isAm ? 'ድጋፍ እና ክርክሮች' : 'Support & Dispute Cases'}
          </button>
          <button
            id={reportsTabId}
            type="button"
            role="tab"
            aria-selected={activeTab === 'reports'}
            aria-controls={reportsPanelId}
            className={`${styles.tabBtn} ${activeTab === 'reports' ? styles.tabBtnActive : ''}`.trim()}
            onClick={() => setActiveTab('reports')}
          >
            {isAm ? 'የተጠቃሚ ሪፖርቶች' : 'User Reports Queue'}
          </button>
          <button
            id={feedbackTabId}
            type="button"
            role="tab"
            aria-selected={activeTab === 'feedback'}
            aria-controls={feedbackPanelId}
            className={`${styles.tabBtn} ${activeTab === 'feedback' ? styles.tabBtnActive : ''}`.trim()}
            onClick={() => setActiveTab('feedback')}
          >
            {isAm ? 'የግብረ-መልስ ማስተካከያ' : 'Feedback Moderation'}
          </button>
        </div>
      </Card>

      {/* TAB 1: Support & Dispute Cases */}
      {activeTab === 'cases' ? (
        <div
          id={casesPanelId}
          className={styles.split7_5}
          role="tabpanel"
          aria-labelledby={casesTabId}
        >
          <Card padding="md">
            <div className={styles.sectionHeader}>
              <div>
                <h2 className={styles.sectionTitle}>Support &amp; Dispute Cases</h2>
                <p className={styles.sectionSubtitle}>
                  {casesPage
                    ? `${casesPage.totalItems} matching cases`
                    : 'Loading administrative support queue…'}
                </p>
              </div>
              <div className={styles.segmentedGroup} role="group" aria-label="Support case status filter">
                <button
                  type="button"
                  aria-pressed={caseStatusFilter === 'ALL'}
                  className={`${styles.segmentedBtn} ${
                    caseStatusFilter === 'ALL' ? styles.segmentedBtnActive : ''
                  }`.trim()}
                  onClick={() => {
                    setCaseStatusFilter('ALL');
                    setCasesPageNum(0);
                  }}
                >
                  All Statuses
                </button>
                {CASE_STATUS_OPTIONS.map((status) => (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={caseStatusFilter === status}
                    className={`${styles.segmentedBtn} ${
                      caseStatusFilter === status ? styles.segmentedBtnActive : ''
                    }`.trim()}
                    onClick={() => {
                      setCaseStatusFilter(status);
                      setCasesPageNum(0);
                    }}
                  >
                    {humanizeEnumLabel(status)}
                  </button>
                ))}
              </div>
            </div>

            <ProblemAlert error={casesError} fallbackTitle="Unable to load support cases" />

            {casesLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                <Skeleton height="48px" />
                <Skeleton height="48px" />
                <Skeleton height="48px" />
              </div>
            ) : casesPage && casesPage.items.length > 0 ? (
              <>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">Case ID</th>
                        <th scope="col">Type</th>
                        <th scope="col">Linked Entity</th>
                        <th scope="col">Status</th>
                        <th scope="col">Opened (EAT)</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {casesPage.items.map((row) => {
                        const isSelected = selectedCaseId === row.id;
                        return (
                          <tr
                            key={row.id}
                            className={`${styles.tableRowSelectable} ${
                              isSelected ? styles.tableRowSelected : ''
                            }`.trim()}
                          >
                            <td>
                              <div className={styles.monoId}>{row.id}</div>
                              <div
                                style={{
                                  fontSize: 'var(--text-eyebrow-size)',
                                  color: 'var(--color-text-muted)',
                                }}
                              >
                                {row.creatorAccountId}
                              </div>
                            </td>
                            <td>
                              <Badge tone={row.type === 'BOOKING_DISPUTE' ? 'warning' : 'info'}>
                                {humanizeEnumLabel(row.type)}
                              </Badge>
                            </td>
                            <td className={styles.monoId}>
                              {row.bookingId
                                ? `Booking: ${row.bookingId}`
                                : row.requestId
                                  ? `Request: ${row.requestId}`
                                  : 'General Support'}
                            </td>
                            <td>
                              <Badge tone={getStatusBadgeTone(row.status)}>
                                {humanizeEnumLabel(row.status)}
                              </Badge>
                            </td>
                            <td className="lenny-tabular-nums">
                              {formatEatDateTime(row.createdAt)}
                            </td>
                            <td>
                              <Button
                                size="sm"
                                variant={isSelected ? 'primary' : 'secondary'}
                                aria-label={`Review case ${row.id}`}
                                onClick={() => void handleSelectSupportCase(row.id)}
                              >
                                Review Case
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
                    Page {casesPage.page + 1} of {Math.max(1, casesPage.totalPages)} ·{' '}
                    {casesPage.totalItems} total cases
                  </span>
                  <div className={styles.paginationControls}>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={casesPageNum === 0}
                      onClick={() => setCasesPageNum((p) => Math.max(0, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!casesPage.hasNext}
                      onClick={() => setCasesPageNum((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            ) : !casesError ? (
              <EmptyState
                title="No support cases match this status"
                description="Switch the status filter above to review resolved, closed, or pending tickets."
              />
            ) : null}
          </Card>

          <aside
            className={styles.splitInspectorSticky}
            aria-label="Support case review inspector"
          >
            <Card padding="md">
              <div className={styles.inspectorHeader}>
                <div>
                  <h2 className={styles.inspectorTitle}>Case Review Drawer</h2>
                  <p className={styles.sectionSubtitle}>
                    Administrative outcome &amp; private internal notes
                  </p>
                </div>
                {selectedCaseDetail ? (
                  <Badge tone={getStatusBadgeTone(selectedCaseDetail.status)}>
                    {humanizeEnumLabel(selectedCaseDetail.status)}
                  </Badge>
                ) : null}
              </div>

              <div style={{ marginTop: 'var(--space-3)' }}>
                <ProblemAlert error={caseDetailError} fallbackTitle="Unable to load support case" />
              </div>

              {!selectedCaseId && !caseDetailLoading && !caseDetailError ? (
                <div style={{ marginTop: 'var(--space-4)' }}>
                  <EmptyState
                    title="Select a support case"
                    description="Choose Review Case from the queue to inspect details, booking links, and record a resolution."
                  />
                </div>
              ) : caseDetailLoading ? (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-3)',
                    marginTop: 'var(--space-4)',
                  }}
                >
                  <Skeleton height="84px" />
                  <Skeleton height="120px" />
                </div>
              ) : selectedCaseDetail ? (
                <div className={styles.formStack} style={{ marginTop: 'var(--space-4)' }}>
                  <div className={styles.metaGrid}>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Case ID</span>
                      <span className={`${styles.metaVal} ${styles.monoId}`}>
                        {selectedCaseDetail.id}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Type</span>
                      <span className={styles.metaVal}>
                        {humanizeEnumLabel(selectedCaseDetail.type)}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Creator Account</span>
                      <span className={`${styles.metaVal} ${styles.monoId}`}>
                        {selectedCaseDetail.creatorAccountId}
                      </span>
                      <Link
                        to={`/admin/users?accountId=${encodeURIComponent(selectedCaseDetail.creatorAccountId)}`}
                        className={styles.inlineLink}
                      >
                        Inspect Creator Account
                      </Link>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Assigned Admin</span>
                      <span className={`${styles.metaVal} ${styles.monoId}`}>
                        {selectedCaseDetail.assignedAdminId ?? 'Unassigned'}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Booking ID</span>
                      <span className={`${styles.metaVal} ${styles.monoId}`}>
                        {selectedCaseDetail.bookingId ?? '—'}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Request ID</span>
                      <span className={`${styles.metaVal} ${styles.monoId}`}>
                        {selectedCaseDetail.requestId ?? '—'}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Resolved At (EAT)</span>
                      <span className={styles.metaVal}>
                        {formatEatDateTime(selectedCaseDetail.resolvedAt)}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Last Updated (EAT)</span>
                      <span className={styles.metaVal}>
                        {formatEatDateTime(selectedCaseDetail.updatedAt)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className={styles.metaKey}>Submitted Description</span>
                    <p className={styles.quoteBox} style={{ marginTop: '4px' }}>
                      {selectedCaseDetail.description}
                    </p>
                  </div>

                  {selectedCaseDetail.resolutionOutcome ? (
                    <div className={styles.timelineItem}>
                      <span className={styles.metaKey}>Recorded Resolution Outcome</span>
                      <span style={{ fontSize: 'var(--text-caption-size)' }}>
                        {selectedCaseDetail.resolutionOutcome}
                      </span>
                    </div>
                  ) : null}

                  <div className={styles.warningNotice}>
                    Recording a support or dispute review updates the case status, private internal note, and administrative resolution outcome only. Platform resolution performs no payment reversal or financial settlement and does not automatically transition an UNDER_REVIEW booking.
                  </div>

                  <form
                    className={styles.formStack}
                    onSubmit={(e) => void handleCaseReviewSubmit(e)}
                  >
                    <div className={styles.formStack}>
                      <label htmlFor={caseStatusFieldId} className={styles.fieldLabel}>
                        Case Status
                      </label>
                      <select
                        id={caseStatusFieldId}
                        className={styles.select}
                        value={caseReviewStatus}
                        disabled={caseSubmitting}
                        onChange={(e) => setCaseReviewStatus(e.target.value as SupportCaseStatus)}
                      >
                        {CASE_STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className={styles.formStack}>
                      <div className={styles.timelineTop}>
                        <label htmlFor={caseNoteFieldId} className={styles.fieldLabel}>
                          Internal Admin Note (Private)
                        </label>
                        <Badge tone="neutral">Admin-Only</Badge>
                      </div>
                      <textarea
                        id={caseNoteFieldId}
                        className={styles.textarea}
                        disabled={caseSubmitting}
                        maxLength={2000}
                        placeholder="Private administrative notes (omitted from customer/provider projections)..."
                        value={caseInternalNote}
                        onChange={(e) => {
                          setCaseInternalNote(e.target.value);
                          if (caseValidationError) setCaseValidationError(null);
                        }}
                      />
                    </div>

                    <div className={styles.formStack}>
                      <label htmlFor={caseOutcomeFieldId} className={styles.fieldLabel}>
                        Resolution Outcome
                      </label>
                      <textarea
                        id={caseOutcomeFieldId}
                        className={styles.textarea}
                        disabled={caseSubmitting}
                        maxLength={1000}
                        placeholder="Official administrative outcome recorded for this case..."
                        value={caseResolutionOutcome}
                        onChange={(e) => {
                          setCaseResolutionOutcome(e.target.value);
                          if (caseValidationError) setCaseValidationError(null);
                        }}
                      />
                    </div>

                    {caseValidationError ? (
                      <p className={styles.fieldError} role="alert">
                        {caseValidationError}
                      </p>
                    ) : null}

                    <ProblemAlert
                      error={caseSubmitError}
                      fallbackTitle="Unable to save case review"
                    />

                    {caseSaveNotice ? (
                      <div className={styles.successNotice} role="status">
                        {caseSaveNotice}
                      </div>
                    ) : null}

                    <Button
                      type="submit"
                      variant="primary"
                      fullWidth
                      isLoading={caseSubmitting}
                      disabled={caseSubmitting}
                    >
                      Save Case Review
                    </Button>
                  </form>
                </div>
              ) : null}
            </Card>
          </aside>
        </div>
      ) : null}

      {/* TAB 2: User Reports Queue */}
      {activeTab === 'reports' ? (
        <div
          id={reportsPanelId}
          className={styles.split7_5}
          role="tabpanel"
          aria-labelledby={reportsTabId}
        >
          <Card padding="md">
            <div className={styles.sectionHeader}>
              <div>
                <h2 className={styles.sectionTitle}>User Reports Queue</h2>
                <p className={styles.sectionSubtitle}>
                  {reportsPage
                    ? `${reportsPage.totalItems} safety and conduct reports`
                    : 'Loading reports queue…'}
                </p>
              </div>
              <div className={styles.segmentedGroup} role="group" aria-label="Report status filter">
                <button
                  type="button"
                  aria-pressed={reportStatusFilter === 'ALL'}
                  className={`${styles.segmentedBtn} ${
                    reportStatusFilter === 'ALL' ? styles.segmentedBtnActive : ''
                  }`.trim()}
                  onClick={() => {
                    setReportStatusFilter('ALL');
                    setReportsPageNum(0);
                  }}
                >
                  All Statuses
                </button>
                {REPORT_STATUS_OPTIONS.map((status) => (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={reportStatusFilter === status}
                    className={`${styles.segmentedBtn} ${
                      reportStatusFilter === status ? styles.segmentedBtnActive : ''
                    }`.trim()}
                    onClick={() => {
                      setReportStatusFilter(status);
                      setReportsPageNum(0);
                    }}
                  >
                    {humanizeEnumLabel(status)}
                  </button>
                ))}
              </div>
            </div>

            <ProblemAlert error={reportsError} fallbackTitle="Unable to load reports queue" />

            {reportsLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                <Skeleton height="48px" />
                <Skeleton height="48px" />
              </div>
            ) : reportsPage && reportsPage.items.length > 0 ? (
              <>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">Report ID</th>
                        <th scope="col">Category</th>
                        <th scope="col">Reported Account</th>
                        <th scope="col">Status</th>
                        <th scope="col">Submitted (EAT)</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportsPage.items.map((row) => {
                        const isSelected = selectedReport?.id === row.id;
                        return (
                          <tr
                            key={row.id}
                            className={`${styles.tableRowSelectable} ${
                              isSelected ? styles.tableRowSelected : ''
                            }`.trim()}
                          >
                            <td className={styles.monoId}>{row.id}</td>
                            <td>
                              <Badge tone="warning">{humanizeEnumLabel(row.category)}</Badge>
                            </td>
                            <td>
                              <div className={styles.monoId}>{row.reportedAccountId}</div>
                              {row.relatedEntityType ? (
                                <div
                                  style={{
                                    fontSize: 'var(--text-eyebrow-size)',
                                    color: 'var(--color-text-muted)',
                                  }}
                                >
                                  {row.relatedEntityType}: {row.relatedEntityId ?? '—'}
                                </div>
                              ) : null}
                            </td>
                            <td>
                              <Badge tone={getStatusBadgeTone(row.status)}>
                                {humanizeEnumLabel(row.status)}
                              </Badge>
                            </td>
                            <td className="lenny-tabular-nums">
                              {formatEatDateTime(row.createdAt)}
                            </td>
                            <td>
                              <Button
                                size="sm"
                                variant={isSelected ? 'primary' : 'secondary'}
                                aria-label={`Review report ${row.id}`}
                                onClick={() => handleSelectReport(row)}
                              >
                                Review Report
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
                    Page {reportsPage.page + 1} of {Math.max(1, reportsPage.totalPages)} ·{' '}
                    {reportsPage.totalItems} total reports
                  </span>
                  <div className={styles.paginationControls}>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={reportsPageNum === 0}
                      onClick={() => setReportsPageNum((p) => Math.max(0, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!reportsPage.hasNext}
                      onClick={() => setReportsPageNum((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            ) : !reportsError ? (
              <EmptyState
                title="No reports match this filter"
                description="Switch the report status filter to inspect other submissions."
              />
            ) : null}
          </Card>

          <aside className={styles.splitInspectorSticky} aria-label="Report review inspector">
            <Card padding="md">
              <div className={styles.inspectorHeader}>
                <div>
                  <h2 className={styles.inspectorTitle}>Report Moderation Drawer</h2>
                  <p className={styles.sectionSubtitle}>
                    Context verification &amp; administrative disposition
                  </p>
                </div>
                {selectedReport ? (
                  <Badge tone={getStatusBadgeTone(selectedReport.status)}>
                    {humanizeEnumLabel(selectedReport.status)}
                  </Badge>
                ) : null}
              </div>

              {selectedReport ? (
                <div className={styles.formStack} style={{ marginTop: 'var(--space-4)' }}>
                  <div className={styles.metaGrid}>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Report ID</span>
                      <span className={`${styles.metaVal} ${styles.monoId}`}>
                        {selectedReport.id}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Category</span>
                      <span className={styles.metaVal}>
                        {humanizeEnumLabel(selectedReport.category)}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Reporter Account</span>
                      <span className={`${styles.metaVal} ${styles.monoId}`}>
                        {selectedReport.reporterAccountId}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Reported Account</span>
                      <span className={`${styles.metaVal} ${styles.monoId}`}>
                        {selectedReport.reportedAccountId}
                      </span>
                      <Link
                        to={`/admin/users?accountId=${encodeURIComponent(selectedReport.reportedAccountId)}`}
                        className={styles.inlineLink}
                      >
                        Manage Account Status
                      </Link>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Related Entity</span>
                      <span className={`${styles.metaVal} ${styles.monoId}`}>
                        {selectedReport.relatedEntityType
                          ? `${selectedReport.relatedEntityType}: ${selectedReport.relatedEntityId ?? '—'}`
                          : 'None'}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Reviewed At (EAT)</span>
                      <span className={styles.metaVal}>
                        {formatEatDateTime(selectedReport.reviewedAt)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className={styles.metaKey}>Report Statement</span>
                    <p className={styles.quoteBox} style={{ marginTop: '4px' }}>
                      {selectedReport.description}
                    </p>
                  </div>

                  {selectedReport.moderationNote ? (
                    <div className={styles.timelineItem}>
                      <span className={styles.metaKey}>Recorded Moderation Note</span>
                      <span style={{ fontSize: 'var(--text-caption-size)' }}>
                        {selectedReport.moderationNote}
                      </span>
                    </div>
                  ) : null}

                  <form
                    className={styles.formStack}
                    onSubmit={(e) => void handleReportReviewSubmit(e)}
                  >
                    <div className={styles.formStack}>
                      <label htmlFor={reportStatusFieldId} className={styles.fieldLabel}>
                        Report Status
                      </label>
                      <select
                        id={reportStatusFieldId}
                        className={styles.select}
                        value={reportReviewStatus}
                        disabled={reportSubmitting}
                        onChange={(e) => setReportReviewStatus(e.target.value as ReportStatus)}
                      >
                        {REPORT_STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className={styles.formStack}>
                      <label htmlFor={reportNoteFieldId} className={styles.fieldLabel}>
                        Moderation Note
                      </label>
                      <textarea
                        id={reportNoteFieldId}
                        className={styles.textarea}
                        disabled={reportSubmitting}
                        maxLength={1000}
                        placeholder="Document moderation findings and disposition rationale..."
                        value={reportModerationNote}
                        onChange={(e) => {
                          setReportModerationNote(e.target.value);
                          if (reportValidationError) setReportValidationError(null);
                        }}
                      />
                    </div>

                    {reportValidationError ? (
                      <p className={styles.fieldError} role="alert">
                        {reportValidationError}
                      </p>
                    ) : null}

                    <ProblemAlert
                      error={reportSubmitError}
                      fallbackTitle="Unable to save report review"
                    />

                    {reportSaveNotice ? (
                      <div className={styles.successNotice} role="status">
                        {reportSaveNotice}
                      </div>
                    ) : null}

                    <Button
                      type="submit"
                      variant="primary"
                      fullWidth
                      isLoading={reportSubmitting}
                      disabled={reportSubmitting}
                    >
                      Save Report Review
                    </Button>
                  </form>
                </div>
              ) : (
                <div style={{ marginTop: 'var(--space-4)' }}>
                  <EmptyState
                    title="Select a report"
                    description="Choose Review Report from the table to inspect context and record a moderation decision."
                  />
                </div>
              )}
            </Card>
          </aside>
        </div>
      ) : null}

      {/* TAB 3: Feedback Moderation */}
      {activeTab === 'feedback' ? (
        <div
          id={feedbackPanelId}
          className={styles.split7_5}
          role="tabpanel"
          aria-labelledby={feedbackTabId}
        >
          <Card padding="md">
            <div className={styles.sectionHeader}>
              <div>
                <h2 className={styles.sectionTitle}>Feedback Moderation</h2>
                <p className={styles.sectionSubtitle}>
                  Hide or restore public feedback visibility while preserving original rating and comment evidence.
                </p>
              </div>
              {feedbackPage ? (
                <Badge tone="neutral">{feedbackPage.totalItems} Total Reviews</Badge>
              ) : null}
            </div>

            <ProblemAlert error={feedbackError} fallbackTitle="Unable to load feedback queue" />

            {feedbackLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                <Skeleton height="48px" />
                <Skeleton height="48px" />
              </div>
            ) : feedbackPage && feedbackPage.items.length > 0 ? (
              <>
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">Feedback ID</th>
                        <th scope="col">Direction</th>
                        <th scope="col">Rating</th>
                        <th scope="col">Comment</th>
                        <th scope="col">Visibility</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {feedbackPage.items.map((row) => {
                        const isSelected = selectedFeedback?.id === row.id;
                        return (
                          <tr
                            key={row.id}
                            className={`${styles.tableRowSelectable} ${
                              isSelected ? styles.tableRowSelected : ''
                            }`.trim()}
                          >
                            <td>
                              <div className={styles.monoId}>{row.id}</div>
                              <div
                                style={{
                                  fontSize: 'var(--text-eyebrow-size)',
                                  color: 'var(--color-text-muted)',
                                }}
                              >
                                Booking: {row.bookingId}
                              </div>
                            </td>
                            <td>
                              <Badge tone="info">{humanizeEnumLabel(row.direction)}</Badge>
                            </td>
                            <td>
                              <span className={styles.starRow}>
                                <RatingStarIcon />
                                <span>{row.rating} / 5</span>
                              </span>
                            </td>
                            <td style={{ maxWidth: '28ch' }}>
                              {row.comment ?? 'No written comment'}
                            </td>
                            <td>
                              <Badge tone={row.visible ? 'success' : 'warning'}>
                                {row.visible ? 'Visible' : 'Hidden'}
                              </Badge>
                            </td>
                            <td>
                              <Button
                                size="sm"
                                variant={isSelected ? 'primary' : 'secondary'}
                                aria-label={`Moderate feedback ${row.id}`}
                                onClick={() => handleSelectFeedback(row)}
                              >
                                Moderate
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
                    Page {feedbackPage.page + 1} of {Math.max(1, feedbackPage.totalPages)} ·{' '}
                    {feedbackPage.totalItems} total feedback records
                  </span>
                  <div className={styles.paginationControls}>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={feedbackPageNum === 0}
                      onClick={() => setFeedbackPageNum((p) => Math.max(0, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!feedbackPage.hasNext}
                      onClick={() => setFeedbackPageNum((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            ) : !feedbackError ? (
              <EmptyState
                title="No feedback records available"
                description="Completed booking ratings and comments appear here for visibility moderation."
              />
            ) : null}
          </Card>

          <aside
            className={styles.splitInspectorSticky}
            aria-label="Feedback moderation inspector"
          >
            <Card padding="md">
              <div className={styles.inspectorHeader}>
                <div>
                  <h2 className={styles.inspectorTitle}>Feedback Visibility Control</h2>
                  <p className={styles.sectionSubtitle}>
                    Immutable feedback record &amp; visibility toggle
                  </p>
                </div>
                {selectedFeedback ? (
                  <Badge tone={selectedFeedback.visible ? 'success' : 'warning'}>
                    {selectedFeedback.visible ? 'Visible' : 'Hidden'}
                  </Badge>
                ) : null}
              </div>

              {selectedFeedback ? (
                <div className={styles.formStack} style={{ marginTop: 'var(--space-4)' }}>
                  <div className={styles.metaGrid}>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Feedback ID</span>
                      <span className={`${styles.metaVal} ${styles.monoId}`}>
                        {selectedFeedback.id}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Booking ID</span>
                      <span className={`${styles.metaVal} ${styles.monoId}`}>
                        {selectedFeedback.bookingId}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Direction</span>
                      <span className={styles.metaVal}>
                        {humanizeEnumLabel(selectedFeedback.direction)}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Rating</span>
                      <span className={styles.metaVal}>{selectedFeedback.rating} / 5</span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Moderated By</span>
                      <span className={`${styles.metaVal} ${styles.monoId}`}>
                        {selectedFeedback.moderatedBy ?? '—'}
                      </span>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Moderated At (EAT)</span>
                      <span className={styles.metaVal}>
                        {formatEatDateTime(selectedFeedback.moderatedAt)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className={styles.metaKey}>Preserved Original Comment</span>
                    <p className={styles.quoteBox} style={{ marginTop: '4px' }}>
                      {selectedFeedback.comment ?? 'No written comment submitted.'}
                    </p>
                  </div>

                  {selectedFeedback.moderationReason ? (
                    <div className={styles.timelineItem}>
                      <span className={styles.metaKey}>Last Moderation Reason</span>
                      <span style={{ fontSize: 'var(--text-caption-size)' }}>
                        {selectedFeedback.moderationReason}
                      </span>
                    </div>
                  ) : null}

                  <div className={styles.complianceNotice}>
                    Moderation changes public visibility only; original rating and comment evidence are permanently retained for auditability.
                  </div>

                  <div className={styles.formStack}>
                    <label htmlFor={feedbackReasonFieldId} className={styles.fieldLabel}>
                      Moderation Reason (Optional)
                    </label>
                    <textarea
                      id={feedbackReasonFieldId}
                      className={styles.textarea}
                      disabled={feedbackSubmitting}
                      maxLength={1000}
                      placeholder="Optional reason recorded alongside visibility change..."
                      value={feedbackReason}
                      onChange={(e) => {
                        setFeedbackReason(e.target.value);
                        if (feedbackValidationError) setFeedbackValidationError(null);
                      }}
                    />
                  </div>

                  {feedbackValidationError ? (
                    <p className={styles.fieldError} role="alert">
                      {feedbackValidationError}
                    </p>
                  ) : null}

                  <ProblemAlert
                    error={feedbackSubmitError}
                    fallbackTitle="Unable to moderate feedback"
                  />

                  {feedbackSaveNotice ? (
                    <div className={styles.successNotice} role="status">
                      {feedbackSaveNotice}
                    </div>
                  ) : null}

                  <Button
                    type="button"
                    variant={selectedFeedback.visible ? 'danger' : 'primary'}
                    fullWidth
                    isLoading={feedbackSubmitting}
                    disabled={feedbackSubmitting}
                    onClick={() => void handleModerateFeedback(!selectedFeedback.visible)}
                  >
                    {selectedFeedback.visible ? 'Hide from Public' : 'Restore Visibility'}
                  </Button>
                </div>
              ) : (
                <div style={{ marginTop: 'var(--space-4)' }}>
                  <EmptyState
                    title="Select a feedback entry"
                    description="Choose Moderate on any row to inspect original comment evidence and update public visibility."
                  />
                </div>
              )}
            </Card>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
