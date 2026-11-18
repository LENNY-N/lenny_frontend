import type { HttpClient } from '@/api/httpClient';
import type {
  AccountResponse,
  AdminAccountResponse,
  AdminActivityEvent,
  AdminDashboardMetrics,
  AdminFeedbackResponse,
  AdminVerificationSubjectType,
  CategoryResponse,
  ChangeAccountStatusRequest,
  CreateCategoryRequest,
  ModerateFeedbackRequest,
  PageResponse,
  PreferencesResponse,
  ReportResponse,
  ReportStatus,
  ReviewReportRequest,
  ReviewSupportCaseRequest,
  SupportCaseResponse,
  SupportCaseStatus,
  UpdateCategoryRequest,
  UpdatePreferencesRequest,
  VerificationDecisionRequest,
  VerificationResponse,
  VerificationStatus,
  VerificationSummaryResponse,
} from '@/api/types';

export interface ListAdminAuditEventsQuery {
  actorId?: string;
  eventType?: string;
  page?: number;
  size?: number;
}

export interface ListAdminVerificationsQuery {
  subjectType?: AdminVerificationSubjectType;
  status?: VerificationStatus;
  page?: number;
  size?: number;
}

export interface ListAdminSupportCasesQuery {
  status?: SupportCaseStatus;
  page?: number;
  size?: number;
}

export interface ListAdminReportsQuery {
  status?: ReportStatus;
  page?: number;
  size?: number;
}

export interface ListAdminFeedbackQuery {
  page?: number;
  size?: number;
}

export function getAdminDashboard(
  httpClient: HttpClient,
  signal?: AbortSignal,
): Promise<AdminDashboardMetrics> {
  return httpClient.get<AdminDashboardMetrics>('/admin/dashboard', { signal });
}

export function listAdminAuditEvents(
  httpClient: HttpClient,
  query: ListAdminAuditEventsQuery = {},
  signal?: AbortSignal,
): Promise<PageResponse<AdminActivityEvent>> {
  return httpClient.get<PageResponse<AdminActivityEvent>>('/admin/audit-events', {
    query: {
      actorId: query.actorId?.trim() || undefined,
      eventType: query.eventType?.trim() || undefined,
      page: query.page ?? 0,
      size: query.size ?? 20,
    },
    signal,
  });
}

export function listAdminVerifications(
  httpClient: HttpClient,
  query: ListAdminVerificationsQuery = {},
  signal?: AbortSignal,
): Promise<PageResponse<VerificationSummaryResponse>> {
  return httpClient.get<PageResponse<VerificationSummaryResponse>>('/admin/verifications', {
    query: {
      subjectType: query.subjectType,
      status: query.status,
      page: query.page ?? 0,
      size: query.size ?? 20,
    },
    signal,
  });
}

export function getAdminVerificationDetail(
  httpClient: HttpClient,
  verificationId: string,
  signal?: AbortSignal,
): Promise<VerificationResponse> {
  return httpClient.get<VerificationResponse>(
    `/admin/verifications/${encodeURIComponent(verificationId)}`,
    { signal },
  );
}

export function submitAdminVerificationDecision(
  httpClient: HttpClient,
  verificationId: string,
  body: VerificationDecisionRequest,
): Promise<VerificationResponse> {
  return httpClient.post<VerificationResponse>(
    `/admin/verifications/${encodeURIComponent(verificationId)}/decision`,
    body,
  );
}

export function updateAdminAccountStatus(
  httpClient: HttpClient,
  accountId: string,
  body: ChangeAccountStatusRequest,
): Promise<AdminAccountResponse> {
  return httpClient.post<AdminAccountResponse>(
    `/admin/accounts/${encodeURIComponent(accountId)}/status`,
    body,
  );
}

export function listAdminSupportCases(
  httpClient: HttpClient,
  query: ListAdminSupportCasesQuery = {},
  signal?: AbortSignal,
): Promise<PageResponse<SupportCaseResponse>> {
  return httpClient.get<PageResponse<SupportCaseResponse>>('/admin/support-cases', {
    query: {
      status: query.status,
      page: query.page ?? 0,
      size: query.size ?? 20,
    },
    signal,
  });
}

export function getAdminSupportCaseDetail(
  httpClient: HttpClient,
  caseId: string,
  signal?: AbortSignal,
): Promise<SupportCaseResponse> {
  return httpClient.get<SupportCaseResponse>(
    `/admin/support-cases/${encodeURIComponent(caseId)}`,
    { signal },
  );
}

export function reviewAdminSupportCase(
  httpClient: HttpClient,
  caseId: string,
  body: ReviewSupportCaseRequest,
): Promise<SupportCaseResponse> {
  return httpClient.post<SupportCaseResponse>(
    `/admin/support-cases/${encodeURIComponent(caseId)}/review`,
    body,
  );
}

export function listAdminReports(
  httpClient: HttpClient,
  query: ListAdminReportsQuery = {},
  signal?: AbortSignal,
): Promise<PageResponse<ReportResponse>> {
  return httpClient.get<PageResponse<ReportResponse>>('/admin/reports', {
    query: {
      status: query.status,
      page: query.page ?? 0,
      size: query.size ?? 20,
    },
    signal,
  });
}

export function reviewAdminReport(
  httpClient: HttpClient,
  reportId: string,
  body: ReviewReportRequest,
): Promise<ReportResponse> {
  return httpClient.post<ReportResponse>(
    `/admin/reports/${encodeURIComponent(reportId)}/review`,
    body,
  );
}

export function listAdminFeedback(
  httpClient: HttpClient,
  query: ListAdminFeedbackQuery = {},
  signal?: AbortSignal,
): Promise<PageResponse<AdminFeedbackResponse>> {
  return httpClient.get<PageResponse<AdminFeedbackResponse>>('/admin/feedback', {
    query: {
      page: query.page ?? 0,
      size: query.size ?? 20,
    },
    signal,
  });
}

export function moderateAdminFeedback(
  httpClient: HttpClient,
  feedbackId: string,
  body: ModerateFeedbackRequest,
): Promise<AdminFeedbackResponse> {
  return httpClient.post<AdminFeedbackResponse>(
    `/admin/feedback/${encodeURIComponent(feedbackId)}/moderation`,
    body,
  );
}

export function listAdminCategories(
  httpClient: HttpClient,
  signal?: AbortSignal,
): Promise<CategoryResponse[]> {
  return httpClient.get<CategoryResponse[]>('/admin/categories', { signal });
}

export function createAdminCategory(
  httpClient: HttpClient,
  body: CreateCategoryRequest,
): Promise<CategoryResponse> {
  return httpClient.post<CategoryResponse>('/admin/categories', body);
}

export function updateAdminCategory(
  httpClient: HttpClient,
  categoryId: string,
  body: UpdateCategoryRequest,
): Promise<CategoryResponse> {
  return httpClient.patch<CategoryResponse>(
    `/admin/categories/${encodeURIComponent(categoryId)}`,
    body,
  );
}

export function getAdminCurrentAccount(
  httpClient: HttpClient,
  signal?: AbortSignal,
): Promise<AccountResponse> {
  return httpClient.get<AccountResponse>('/me', { signal });
}

export function getAdminPreferences(
  httpClient: HttpClient,
  signal?: AbortSignal,
): Promise<PreferencesResponse> {
  return httpClient.get<PreferencesResponse>('/me/preferences', { signal });
}

export function updateAdminPreferences(
  httpClient: HttpClient,
  body: UpdatePreferencesRequest,
): Promise<PreferencesResponse> {
  return httpClient.put<PreferencesResponse>('/me/preferences', body);
}

/** Formats an ISO-8601 timestamp into Addis Ababa (EAT, UTC+03:00) display text. */
export function formatEatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Addis_Ababa',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed);
}

/** Formats file sizes cleanly for verification evidence metadata. */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Sums numeric map counts safely. */
export function sumMetricCounts(map: Record<string, number> | undefined): number {
  if (!map) return 0;
  return Object.values(map).reduce((acc, val) => acc + (Number.isFinite(val) ? val : 0), 0);
}

/** Humanizes backend enum keys into readable title-case labels. */
export function humanizeEnumLabel(key: string): string {
  return key
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** Maps verification, account, or booking status strings to design-system Badge tones. */
export function getStatusBadgeTone(
  status: string,
): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  switch (status) {
    case 'APPROVED':
    case 'ACTIVE':
    case 'COMPLETED':
    case 'SUCCESSFUL':
    case 'RESOLVED':
    case 'OPEN':
      return 'success';
    case 'PENDING':
    case 'AWAITING_POSTING_FEE':
    case 'UNDER_REVIEW':
    case 'IN_REVIEW':
    case 'IN_PROGRESS':
    case 'COMPLETION_PENDING':
    case 'SUSPENDED':
      return 'warning';
    case 'REJECTED':
    case 'DEACTIVATED':
    case 'CANCELLED':
    case 'FAILED':
      return 'danger';
    case 'CONFIRMED':
    case 'PROVIDER_SELECTED':
      return 'info';
    case 'DISMISSED':
    case 'CLOSED':
    default:
      return 'neutral';
  }
}
