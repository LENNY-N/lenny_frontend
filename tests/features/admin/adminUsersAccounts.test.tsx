import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AdminAccountResponse,
  AdminActivityEvent,
  AdminDashboardMetrics,
  AuthResponse,
  PageResponse,
  VerificationSummaryResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const ADMIN_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const USER_TARGET_1 = '11111111-1111-1111-1111-111111111111';
const USER_TARGET_2 = '22222222-2222-2222-2222-222222222222';

function makeAdminAuth(): AuthResponse {
  const user: AccountResponse = {
    id: ADMIN_ID,
    email: 'admin.ops@lenny.et',
    phone: '+251911234567',
    status: 'ACTIVE',
    roles: ['ADMIN'],
    contactVerification: { emailVerified: true, phoneVerified: true },
    marketplaceVerifications: [{ role: 'ADMIN', status: 'APPROVED' }],
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  };
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-admin-users',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-admin-users',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
  };
}

const METRICS: AdminDashboardMetrics = {
  totalCustomers: 892,
  totalProviders: 536,
  activeCategories: 24,
  averageProviderRating: 4.8,
  completedServices: 314,
  cancellationCount: 17,
  openReports: 2,
  openSupportCases: 3,
  verificationCounts: { PENDING: 6, APPROVED: 512, REJECTED: 18 },
  requestCounts: { OPEN: 26 },
  bookingCounts: { COMPLETED: 314 },
  postingFeeCounts: { SUCCESSFUL: 842 },
  recentActivity: [],
};

const VERIFICATIONS: VerificationSummaryResponse[] = [
  {
    id: 'ver-user-1',
    subjectType: 'PROVIDER',
    subjectUserId: USER_TARGET_1,
    status: 'APPROVED',
    submittedAt: '2026-11-16T08:00:00Z',
    updatedAt: '2026-11-16T10:00:00Z',
  },
];

describe('Admin Accounts & Status Operations (/admin/users)', () => {
  it('aggregates account references from verifications & audit events without calling nonexistent /admin/users, blocks self-status changes client-side, and strips excluded copy', async () => {
    let nonexistentUsersCalled = 0;
    let statusPosts = 0;

    const auditEvents: AdminActivityEvent[] = [
      {
        id: 'evt-u-1',
        eventType: 'BOOKING_CONFIRMED',
        actorAccountId: USER_TARGET_2,
        subjectType: 'BOOKING',
        subjectId: 'book-202',
        occurredAt: '2026-11-18T09:00:00Z',
      },
      {
        id: 'evt-u-self',
        eventType: 'VERIFICATION_DECIDED',
        actorAccountId: ADMIN_ID,
        subjectType: 'VERIFICATION',
        subjectId: 'ver-user-1',
        occurredAt: '2026-11-18T08:00:00Z',
      },
    ];

    server.use(
      http.get('/api/v1/admin/users', () => {
        nonexistentUsersCalled += 1;
        return HttpResponse.json({}, { status: 404 });
      }),
      http.get('/api/v1/admin/dashboard', () => HttpResponse.json(METRICS)),
      http.get('/api/v1/admin/verifications', () =>
        HttpResponse.json<PageResponse<VerificationSummaryResponse>>({
          items: VERIFICATIONS,
          page: 0,
          size: 20,
          totalItems: VERIFICATIONS.length,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/admin/audit-events', ({ request }) => {
        const url = new URL(request.url);
        const actorId = url.searchParams.get('actorId');
        const items = actorId
          ? auditEvents.filter((e) => e.actorAccountId === actorId)
          : auditEvents;
        return HttpResponse.json<PageResponse<AdminActivityEvent>>({
          items,
          page: 0,
          size: 20,
          totalItems: items.length,
          totalPages: 1,
          hasNext: false,
        });
      }),
      http.post('/api/v1/admin/accounts/:accountId/status', () => {
        statusPosts += 1;
        return HttpResponse.json({});
      }),
    );

    const { user, container } = renderAppAt('/admin/users', { authResponse: makeAdminAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: /accounts & status operations/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('1,428')).toBeInTheDocument();
    expect(screen.getByText('892')).toBeInTheDocument();
    expect(screen.getByText('536')).toBeInTheDocument();
    expect(await screen.findByText(USER_TARGET_1)).toBeInTheDocument();
    expect(screen.getByText(USER_TARGET_2)).toBeInTheDocument();
    expect(nonexistentUsersCalled).toBe(0);

    const text = container.textContent ?? '';
    expect(text).not.toMatch(
      /send password reset link|manual account entry|police clearance|kebele id/i,
    );

    // Attempt to select or enter admin's own accountId -> blocked client-side
    const targetInput = screen.getByLabelText(/target account id/i);
    await user.clear(targetInput);
    await user.type(targetInput, ADMIN_ID);

    expect(
      await screen.findByText(/cannot change the status of your own administrator account/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /update account status/i })).toBeDisabled();
    expect(statusPosts).toBe(0);
  });

  it('submits POST /api/v1/admin/accounts/{accountId}/status with confirmation, renders AdminAccountResponse, refreshes actor audit events, and surfaces backend ProblemDetail errors', async () => {
    const actorAuditRequests: string[] = [];
    let currentEvents: AdminActivityEvent[] = [
      {
        id: 'evt-target-1',
        eventType: 'VERIFICATION_SUBMITTED',
        actorAccountId: USER_TARGET_1,
        subjectType: 'VERIFICATION',
        subjectId: 'ver-user-1',
        occurredAt: '2026-11-18T08:00:00Z',
      },
    ];
    let failNextStatusChange = false;
    let capturedBody: Record<string, unknown> | null = null;

    server.use(
      http.get('/api/v1/admin/dashboard', () => HttpResponse.json(METRICS)),
      http.get('/api/v1/admin/verifications', () =>
        HttpResponse.json<PageResponse<VerificationSummaryResponse>>({
          items: VERIFICATIONS,
          page: 0,
          size: 20,
          totalItems: VERIFICATIONS.length,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/admin/audit-events', ({ request }) => {
        const url = new URL(request.url);
        const actorId = url.searchParams.get('actorId');
        if (actorId) {
          actorAuditRequests.push(actorId);
        }
        const items = actorId
          ? currentEvents.filter((e) => e.actorAccountId === actorId)
          : currentEvents;
        return HttpResponse.json<PageResponse<AdminActivityEvent>>({
          items,
          page: 0,
          size: 20,
          totalItems: items.length,
          totalPages: 1,
          hasNext: false,
        });
      }),
      http.post('/api/v1/admin/accounts/:accountId/status', async ({ params, request }) => {
        if (failNextStatusChange) {
          return HttpResponse.json(
            {
              title: 'Conflict',
              status: 409,
              detail: 'Administrators cannot alter their own account status.',
              code: 'SELF_STATUS_CHANGE_FORBIDDEN',
              requestId: 'req-self-409',
            },
            { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        capturedBody = (await request.json()) as Record<string, unknown>;
        const accountId = String(params.accountId);
        currentEvents = [
          {
            id: 'evt-status-updated',
            eventType: 'ACCOUNT_STATUS_CHANGED',
            actorAccountId: accountId,
            subjectType: 'ACCOUNT',
            subjectId: accountId,
            occurredAt: '2026-11-18T11:30:00Z',
          },
          ...currentEvents,
        ];
        return HttpResponse.json<AdminAccountResponse>({
          id: accountId,
          roles: ['SERVICE_PROVIDER'],
          status: capturedBody.status as AdminAccountResponse['status'],
          updatedAt: '2026-11-18T11:30:00Z',
        });
      }),
    );

    const { user } = renderAppAt('/admin/users', { authResponse: makeAdminAuth() });

    await user.click(await screen.findByRole('button', { name: new RegExp(`inspect ${USER_TARGET_1}`, 'i') }));

    await waitFor(() => {
      expect(actorAuditRequests).toContain(USER_TARGET_1);
    });
    expect(await screen.findByText('evt-target-1')).toBeInTheDocument();

    // Must require confirmation checkbox before submit
    await user.selectOptions(screen.getByLabelText(/target account status/i), 'SUSPENDED');
    expect(screen.getByRole('button', { name: /update account status/i })).toBeDisabled();

    await user.click(screen.getByLabelText(/revoke active sessions and invalidate access tokens/i));
    await user.click(screen.getByRole('button', { name: /update account status/i }));

    await waitFor(() => {
      expect(capturedBody).toEqual({ status: 'SUSPENDED' });
    });

    // Renders AdminAccountResponse (roles, status) and refreshes actorId audit events
    const resultCard = await screen.findByTestId('account-status-result');
    expect(within(resultCard).getByText('SERVICE_PROVIDER')).toBeInTheDocument();
    expect(within(resultCard).getByText('SUSPENDED')).toBeInTheDocument();
    expect(await screen.findByText('evt-status-updated')).toBeInTheDocument();

    // Surfaces backend ProblemDetail error when API rejects
    failNextStatusChange = true;
    await user.selectOptions(screen.getByLabelText(/target account status/i), 'ACTIVE');
    await user.click(screen.getByLabelText(/revoke active sessions and invalidate access tokens/i));
    await user.click(screen.getByRole('button', { name: /update account status/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('SELF_STATUS_CHANGE_FORBIDDEN');
    expect(alert).toHaveTextContent('req-self-409');
  });
});
