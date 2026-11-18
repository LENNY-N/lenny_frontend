import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AdminFeedbackResponse,
  AuthResponse,
  PageResponse,
  ReportResponse,
  SupportCaseResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const ADMIN_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const CUST_ID = '11111111-1111-1111-1111-111111111111';
const PROV_ID = '22222222-2222-2222-2222-222222222222';

function makeAuth(role: 'ADMIN' | 'CUSTOMER' | 'SERVICE_PROVIDER' = 'ADMIN'): AuthResponse {
  const user: AccountResponse = {
    id: ADMIN_ID,
    email: role === 'ADMIN' ? 'trust.ops@lenny.et' : `${role.toLowerCase()}@example.test`,
    phone: '+251911234567',
    status: 'ACTIVE',
    roles: [role],
    contactVerification: { emailVerified: true, phoneVerified: true },
    marketplaceVerifications: [{ role, status: 'APPROVED' }],
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  };
  return {
    tokenType: 'Bearer',
    accessToken: `jwt-${role.toLowerCase()}-moderation`,
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: `ref-${role.toLowerCase()}-moderation`,
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
  };
}

function makeSupportCases(): SupportCaseResponse[] {
  return [
    {
      id: 'sup-case-1042',
      creatorAccountId: CUST_ID,
      type: 'BOOKING_DISPUTE',
      status: 'IN_REVIEW',
      description: 'Scope disagreement regarding replacement kitchen shutoff valve.',
      bookingId: 'book-1024',
      requestId: 'req-1024',
      assignedAdminId: ADMIN_ID,
      internalNote: 'Initial review started with provider call.',
      resolutionOutcome: null,
      resolvedAt: null,
      createdAt: '2026-11-17T09:00:00Z',
      updatedAt: '2026-11-18T08:30:00Z',
    },
    {
      id: 'sup-case-1038',
      creatorAccountId: PROV_ID,
      type: 'SUPPORT',
      status: 'OPEN',
      description: 'Question on posting fee receipt timestamp.',
      bookingId: null,
      requestId: 'req-1018',
      assignedAdminId: null,
      internalNote: null,
      resolutionOutcome: null,
      resolvedAt: null,
      createdAt: '2026-11-16T11:00:00Z',
      updatedAt: '2026-11-16T11:00:00Z',
    },
  ];
}

function makeReports(): ReportResponse[] {
  return [
    {
      id: 'rep-2001',
      reporterAccountId: CUST_ID,
      reportedAccountId: PROV_ID,
      category: 'SPAM',
      description: 'Repeated unsolicited messages after request cancellation.',
      relatedEntityType: 'CONVERSATION',
      relatedEntityId: 'conv-3001',
      status: 'OPEN',
      moderationNote: null,
      reviewedAt: null,
      createdAt: '2026-11-18T07:00:00Z',
    },
    {
      id: 'rep-2002',
      reporterAccountId: PROV_ID,
      reportedAccountId: CUST_ID,
      category: 'HARASSMENT',
      description: 'Abusive language in booking thread.',
      relatedEntityType: 'BOOKING',
      relatedEntityId: 'book-1024',
      status: 'IN_REVIEW',
      moderationNote: 'Awaiting conversation log verification.',
      reviewedAt: null,
      createdAt: '2026-11-17T14:00:00Z',
    },
  ];
}

function makeFeedback(): AdminFeedbackResponse[] {
  return [
    {
      id: 'fb-3001',
      bookingId: 'book-1024',
      direction: 'CUSTOMER_TO_PROVIDER',
      raterAccountId: CUST_ID,
      rateeAccountId: PROV_ID,
      rating: 2,
      comment: 'Delayed arrival by 90 minutes without notice.',
      visible: true,
      moderatedAt: null,
      moderatedBy: null,
      moderationReason: null,
      createdAt: '2026-11-18T06:00:00Z',
    },
    {
      id: 'fb-3002',
      bookingId: 'book-1025',
      direction: 'PROVIDER_TO_CUSTOMER',
      raterAccountId: PROV_ID,
      rateeAccountId: CUST_ID,
      rating: 5,
      comment: 'Clear instructions and prompt site access.',
      visible: true,
      moderatedAt: null,
      moderatedBy: null,
      moderationReason: null,
      createdAt: '2026-11-17T12:00:00Z',
    },
  ];
}

describe('Admin Support, Reports & Feedback Moderation (/admin/support)', () => {
  it('reviews support cases including admin-only internalNote and resolutionOutcome without promising refunds or fake booking transitions', async () => {
    let cases = makeSupportCases();
    const capturedQueries: string[] = [];
    let capturedReviewBody: Record<string, unknown> | null = null;

    server.use(
      http.get('/api/v1/admin/support-cases', ({ request }) => {
        const url = new URL(request.url);
        capturedQueries.push(url.search);
        const status = url.searchParams.get('status') ?? '';
        const filtered = status ? cases.filter((c) => c.status === status) : cases;
        return HttpResponse.json<PageResponse<SupportCaseResponse>>({
          items: filtered,
          page: 0,
          size: 20,
          totalItems: filtered.length,
          totalPages: 1,
          hasNext: false,
        });
      }),
      http.get('/api/v1/admin/support-cases/:caseId', ({ params }) => {
        const found = cases.find((c) => c.id === String(params.caseId));
        if (!found) {
          return HttpResponse.json({ title: 'Not Found', status: 404 }, { status: 404 });
        }
        return HttpResponse.json(found);
      }),
      http.post('/api/v1/admin/support-cases/:caseId/review', async ({ params, request }) => {
        capturedReviewBody = (await request.json()) as Record<string, unknown>;
        const caseId = String(params.caseId);
        const existing = cases.find((c) => c.id === caseId)!;
        const updated: SupportCaseResponse = {
          ...existing,
          status: capturedReviewBody.status as SupportCaseResponse['status'],
          internalNote: (capturedReviewBody.internalNote as string | null) ?? existing.internalNote,
          resolutionOutcome:
            (capturedReviewBody.resolutionOutcome as string | null) ?? existing.resolutionOutcome,
          resolvedAt:
            capturedReviewBody.status === 'RESOLVED' ? '2026-11-18T12:00:00Z' : existing.resolvedAt,
          updatedAt: '2026-11-18T12:00:00Z',
        };
        cases = cases.map((c) => (c.id === caseId ? updated : c));
        return HttpResponse.json(updated);
      }),
    );

    const { user, container } = renderAppAt('/admin/support', { authResponse: makeAuth('ADMIN') });

    expect(
      await screen.findByRole('heading', { level: 1, name: /support, reports & feedback moderation/i }),
    ).toBeInTheDocument();

    const table = await screen.findByRole('table');
    expect(within(table).getByText('sup-case-1042')).toBeInTheDocument();
    expect(within(table).getByText('sup-case-1038')).toBeInTheDocument();

    // Filter by OPEN
    await user.click(screen.getByRole('button', { name: /^open$/i }));
    await waitFor(() => {
      expect(capturedQueries.some((q) => q.includes('status=OPEN'))).toBe(true);
    });
    expect(within(await screen.findByRole('table')).queryByText('sup-case-1042')).not.toBeInTheDocument();

    // Back to ALL and open sup-case-1042 detail
    await user.click(screen.getByRole('button', { name: /^all statuses$/i }));
    await user.click(await screen.findByRole('button', { name: /review case sup-case-1042/i }));

    const inspector = screen.getByRole('complementary', { name: /support case review inspector/i });
    expect(await within(inspector).findByText(/book-1024/i)).toBeInTheDocument();
    expect(within(inspector).getByText(/req-1024/i)).toBeInTheDocument();
    expect(within(inspector).getByText(/admin-only/i)).toBeInTheDocument();
    expect(
      within(inspector).getByText(/performs no payment reversal or financial settlement/i),
    ).toBeInTheDocument();

    // Update status, internalNote, and resolutionOutcome
    await user.selectOptions(within(inspector).getByLabelText(/case status/i), 'RESOLVED');
    const noteField = within(inspector).getByLabelText(/internal admin note/i);
    await user.clear(noteField);
    await user.type(noteField, 'Confirmed provider agreed to inspect valve within warranty window.');
    const outcomeField = within(inspector).getByLabelText(/resolution outcome/i);
    await user.clear(outcomeField);
    await user.type(outcomeField, 'Administrative mediation outcome recorded with follow-up inspection.');
    await user.click(within(inspector).getByRole('button', { name: /save case review/i }));

    await waitFor(() => {
      expect(capturedReviewBody).toEqual({
        status: 'RESOLVED',
        internalNote: 'Confirmed provider agreed to inspect valve within warranty window.',
        resolutionOutcome: 'Administrative mediation outcome recorded with follow-up inspection.',
      });
    });

    expect(
      await within(inspector).findByText(
        'Administrative mediation outcome recorded with follow-up inspection.',
        { selector: 'span' },
      ),
    ).toBeInTheDocument();

    const bodyText = container.textContent ?? '';
    expect(bodyText).not.toMatch(/refund|escrow|payout|automatic.*booking transition|hanna tadesse/i);
  });

  it('switches to User Reports Queue, filters across OPEN/IN_REVIEW/RESOLVED/DISMISSED, and submits review', async () => {
    let reports = makeReports();
    const capturedQueries: string[] = [];
    let capturedReportBody: Record<string, unknown> | null = null;

    server.use(
      http.get('/api/v1/admin/support-cases', () =>
        HttpResponse.json<PageResponse<SupportCaseResponse>>({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/admin/reports', ({ request }) => {
        const url = new URL(request.url);
        capturedQueries.push(url.search);
        const status = url.searchParams.get('status') ?? '';
        const filtered = status ? reports.filter((r) => r.status === status) : reports;
        return HttpResponse.json<PageResponse<ReportResponse>>({
          items: filtered,
          page: 0,
          size: 20,
          totalItems: filtered.length,
          totalPages: 1,
          hasNext: false,
        });
      }),
      http.post('/api/v1/admin/reports/:reportId/review', async ({ params, request }) => {
        capturedReportBody = (await request.json()) as Record<string, unknown>;
        const reportId = String(params.reportId);
        const existing = reports.find((r) => r.id === reportId)!;
        const updated: ReportResponse = {
          ...existing,
          status: capturedReportBody.status as ReportResponse['status'],
          moderationNote: (capturedReportBody.moderationNote as string | null) ?? null,
          reviewedAt: '2026-11-18T12:15:00Z',
        };
        reports = reports.map((r) => (r.id === reportId ? updated : r));
        return HttpResponse.json(updated);
      }),
    );

    const { user } = renderAppAt('/admin/support', { authResponse: makeAuth('ADMIN') });

    await user.click(await screen.findByRole('tab', { name: /user reports queue/i }));

    const table = await screen.findByRole('table');
    expect(await within(table).findByText('rep-2001')).toBeInTheDocument();
    expect(within(table).getByText('rep-2002')).toBeInTheDocument();

    // Filter across statuses
    for (const statusLabel of ['Open', 'In Review', 'Resolved', 'Dismissed'] as const) {
      await user.click(screen.getByRole('button', { name: new RegExp(`^${statusLabel}$`, 'i') }));
    }
    expect(capturedQueries.some((q) => q.includes('status=OPEN'))).toBe(true);
    expect(capturedQueries.some((q) => q.includes('status=IN_REVIEW'))).toBe(true);
    expect(capturedQueries.some((q) => q.includes('status=RESOLVED'))).toBe(true);
    expect(capturedQueries.some((q) => q.includes('status=DISMISSED'))).toBe(true);

    // Return to All Statuses, review rep-2001 as DISMISSED
    await user.click(screen.getByRole('button', { name: /^all statuses$/i }));
    await user.click(await screen.findByRole('button', { name: /review report rep-2001/i }));

    const inspector = screen.getByRole('complementary', { name: /report review inspector/i });
    await user.selectOptions(within(inspector).getByLabelText(/report status/i), 'DISMISSED');
    await user.type(
      within(inspector).getByLabelText(/moderation note/i),
      'No policy breach found upon transcript inspection.',
    );
    await user.click(within(inspector).getByRole('button', { name: /save report review/i }));

    await waitFor(() => {
      expect(capturedReportBody).toEqual({
        status: 'DISMISSED',
        moderationNote: 'No policy breach found upon transcript inspection.',
      });
    });

    expect(
      await within(inspector).findByText('No policy breach found upon transcript inspection.', {
        selector: 'span',
      }),
    ).toBeInTheDocument();
  });

  it('toggles feedback visible false/true via POST .../moderation while preserving original feedback evidence', async () => {
    let feedbackList = makeFeedback();
    const capturedBodies: Array<Record<string, unknown>> = [];

    server.use(
      http.get('/api/v1/admin/support-cases', () =>
        HttpResponse.json<PageResponse<SupportCaseResponse>>({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/admin/feedback', () =>
        HttpResponse.json<PageResponse<AdminFeedbackResponse>>({
          items: feedbackList,
          page: 0,
          size: 20,
          totalItems: feedbackList.length,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.post('/api/v1/admin/feedback/:feedbackId/moderation', async ({ params, request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        capturedBodies.push(body);
        const feedbackId = String(params.feedbackId);
        const existing = feedbackList.find((f) => f.id === feedbackId)!;
        const updated: AdminFeedbackResponse = {
          ...existing,
          visible: Boolean(body.visible),
          moderationReason: (body.reason as string | null) ?? null,
          moderatedAt: '2026-11-18T12:30:00Z',
          moderatedBy: ADMIN_ID,
        };
        feedbackList = feedbackList.map((f) => (f.id === feedbackId ? updated : f));
        return HttpResponse.json(updated);
      }),
    );

    const { user } = renderAppAt('/admin/support', { authResponse: makeAuth('ADMIN') });

    await user.click(await screen.findByRole('tab', { name: /feedback moderation/i }));

    const table = await screen.findByRole('table');
    expect(await within(table).findByText('fb-3001')).toBeInTheDocument();
    expect(within(table).getByText('Delayed arrival by 90 minutes without notice.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /moderate feedback fb-3001/i }));
    const inspector = screen.getByRole('complementary', { name: /feedback moderation inspector/i });

    await user.type(
      within(inspector).getByLabelText(/moderation reason/i),
      'Pending verification of scheduling conflict logs.',
    );
    await user.click(within(inspector).getByRole('button', { name: /hide from public/i }));

    await waitFor(() => {
      expect(capturedBodies[0]).toEqual({
        visible: false,
        reason: 'Pending verification of scheduling conflict logs.',
      });
    });

    // Original comment & rating evidence remain intact while visibility becomes Hidden
    expect(within(inspector).getByText('Delayed arrival by 90 minutes without notice.')).toBeInTheDocument();
    expect(within(inspector).getByText('Hidden')).toBeInTheDocument();

    // Restore visibility
    const reasonBox = within(inspector).getByLabelText(/moderation reason/i);
    await user.clear(reasonBox);
    await user.type(reasonBox, 'Schedule logs verified; restoring public review.');
    await user.click(within(inspector).getByRole('button', { name: /restore visibility/i }));

    await waitFor(() => {
      expect(capturedBodies[1]).toEqual({
        visible: true,
        reason: 'Schedule logs verified; restoring public review.',
      });
    });
    expect(within(inspector).getByText('Visible')).toBeInTheDocument();
    expect(within(table).getByText('Delayed arrival by 90 minutes without notice.')).toBeInTheDocument();
  });

  it('denies non-admin roles and surfaces ProblemAlert on SUPPORT_CASE_NOT_FOUND, REPORT_NOT_FOUND, and FEEDBACK_NOT_FOUND', async () => {
    const custView = renderAppAt('/admin/support', { authResponse: makeAuth('CUSTOMER') });
    expect(await custView.findByRole('alert')).toHaveTextContent(/access denied/i);
    custView.unmount();

    server.use(
      http.get('/api/v1/admin/support-cases', () =>
        HttpResponse.json<PageResponse<SupportCaseResponse>>({
          items: makeSupportCases(),
          page: 0,
          size: 20,
          totalItems: 2,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/admin/support-cases/:caseId', () =>
        HttpResponse.json(
          {
            title: 'Not Found',
            status: 404,
            detail: 'Support case not found.',
            code: 'SUPPORT_CASE_NOT_FOUND',
            requestId: 'req-sup-404',
          },
          { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.get('/api/v1/admin/reports', () =>
        HttpResponse.json<PageResponse<ReportResponse>>({
          items: makeReports(),
          page: 0,
          size: 20,
          totalItems: 2,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.post('/api/v1/admin/reports/:reportId/review', () =>
        HttpResponse.json(
          {
            title: 'Not Found',
            status: 404,
            detail: 'Report record missing.',
            code: 'REPORT_NOT_FOUND',
            requestId: 'req-rep-404',
          },
          { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.get('/api/v1/admin/feedback', () =>
        HttpResponse.json<PageResponse<AdminFeedbackResponse>>({
          items: makeFeedback(),
          page: 0,
          size: 20,
          totalItems: 2,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.post('/api/v1/admin/feedback/:feedbackId/moderation', () =>
        HttpResponse.json(
          {
            title: 'Not Found',
            status: 404,
            detail: 'Feedback record not found.',
            code: 'FEEDBACK_NOT_FOUND',
            requestId: 'req-fb-404',
          },
          { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    const { user } = renderAppAt('/admin/support', { authResponse: makeAuth('ADMIN') });

    await user.click(await screen.findByRole('button', { name: /review case sup-case-1042/i }));
    const caseAlert = await screen.findByRole('alert');
    expect(caseAlert).toHaveTextContent('SUPPORT_CASE_NOT_FOUND');
    expect(caseAlert).toHaveTextContent('req-sup-404');

    await user.click(screen.getByRole('tab', { name: /user reports queue/i }));
    await user.click(await screen.findByRole('button', { name: /review report rep-2001/i }));
    await user.click(screen.getByRole('button', { name: /save report review/i }));
    const reportAlert = await screen.findByRole('alert');
    expect(reportAlert).toHaveTextContent('REPORT_NOT_FOUND');
    expect(reportAlert).toHaveTextContent('req-rep-404');

    await user.click(screen.getByRole('tab', { name: /feedback moderation/i }));
    await user.click(await screen.findByRole('button', { name: /moderate feedback fb-3001/i }));
    await user.click(screen.getByRole('button', { name: /hide from public/i }));
    const fbAlert = await screen.findByRole('alert');
    expect(fbAlert).toHaveTextContent('FEEDBACK_NOT_FOUND');
    expect(fbAlert).toHaveTextContent('req-fb-404');
  });
});
