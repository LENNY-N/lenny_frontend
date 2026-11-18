import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AdminActivityEvent,
  AdminDashboardMetrics,
  AuthResponse,
  PageResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const ADMIN_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const ACTOR_CUST_1 = '11111111-1111-1111-1111-111111111111';
const ACTOR_CUST_2 = '22222222-2222-2222-2222-222222222222';

function makeAuth(role: 'ADMIN' | 'CUSTOMER' | 'SERVICE_PROVIDER' = 'ADMIN'): AuthResponse {
  const user: AccountResponse = {
    id: ADMIN_ID,
    email: role === 'ADMIN' ? 'finance.ops@lenny.et' : `${role.toLowerCase()}@example.test`,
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
    accessToken: `jwt-${role.toLowerCase()}-payments`,
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: `ref-${role.toLowerCase()}-payments`,
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
  };
}

function makeMetrics(overrides: Partial<AdminDashboardMetrics> = {}): AdminDashboardMetrics {
  return {
    totalCustomers: 892,
    totalProviders: 536,
    activeCategories: 24,
    averageProviderRating: 4.8,
    completedServices: 314,
    cancellationCount: 17,
    openReports: 4,
    openSupportCases: 3,
    verificationCounts: { PENDING: 6, APPROVED: 512, REJECTED: 18 },
    requestCounts: { DRAFT: 4, AWAITING_POSTING_FEE: 7, OPEN: 26, PROVIDER_SELECTED: 14, CANCELLED: 8 },
    bookingCounts: { CONFIRMED: 11, IN_PROGRESS: 12, COMPLETION_PENDING: 4, COMPLETED: 314, UNDER_REVIEW: 2, CANCELLED: 17 },
    postingFeeCounts: {
      SUCCESSFUL: 842,
      PENDING: 5,
      FAILED: 12,
      EXPIRED: 2,
    },
    recentActivity: [],
    ...overrides,
  };
}

const FEE_AUDIT_EVENTS: AdminActivityEvent[] = [
  {
    id: 'fee-evt-1',
    eventType: 'POSTING_FEE_PAID',
    actorAccountId: ACTOR_CUST_1,
    subjectType: 'POSTING_FEE',
    subjectId: 'pay-9042',
    occurredAt: '2026-11-18T10:15:00Z',
  },
  {
    id: 'fee-evt-2',
    eventType: 'POSTING_FEE_INITIATED',
    actorAccountId: ACTOR_CUST_2,
    subjectType: 'POSTING_FEE',
    subjectId: 'pay-9041',
    occurredAt: '2026-11-18T09:45:00Z',
  },
  {
    id: 'fee-evt-3',
    eventType: 'POSTING_FEE_FAILED',
    actorAccountId: ACTOR_CUST_2,
    subjectType: 'POSTING_FEE',
    subjectId: 'pay-9038',
    occurredAt: '2026-11-18T08:10:00Z',
  },
];

describe('Admin Posting Fee Metrics & Events (/admin/payments)', () => {
  it('renders postingFeeCounts keys and values directly from /admin/dashboard, shows Posting Fees-only scope notice, and omits escrow/payout/webhook copy', async () => {
    let nonexistentCalls = 0;

    server.use(
      http.get('/api/v1/admin/posting-fees', () => {
        nonexistentCalls += 1;
        return HttpResponse.json({}, { status: 404 });
      }),
      http.get('/api/v1/admin/dashboard', () => HttpResponse.json(makeMetrics())),
      http.get('/api/v1/admin/audit-events', () =>
        HttpResponse.json<PageResponse<AdminActivityEvent>>({
          items: FEE_AUDIT_EVENTS,
          page: 0,
          size: 20,
          totalItems: FEE_AUDIT_EVENTS.length,
          totalPages: 1,
          hasNext: false,
        }),
      ),
    );

    const { container } = renderAppAt('/admin/payments', { authResponse: makeAuth('ADMIN') });

    expect(
      await screen.findByRole('heading', { level: 1, name: /posting fee payments/i }),
    ).toBeInTheDocument();

    const kpiSection = screen.getByRole('region', {
      name: /posting fee transaction counts/i,
    });
    expect(within(kpiSection).getByText(/^successful$/i)).toBeInTheDocument();
    expect(within(kpiSection).getByText('842')).toBeInTheDocument();
    expect(within(kpiSection).getByText(/^pending$/i)).toBeInTheDocument();
    expect(within(kpiSection).getByText('5')).toBeInTheDocument();
    expect(within(kpiSection).getByText(/^failed$/i)).toBeInTheDocument();
    expect(within(kpiSection).getByText('12')).toBeInTheDocument();
    expect(within(kpiSection).getByText(/^expired$/i)).toBeInTheDocument();
    expect(within(kpiSection).getByText('2')).toBeInTheDocument();

    expect(screen.getByText(/^job posting fees only$/i)).toBeInTheDocument();
    expect(nonexistentCalls).toBe(0);

    const bodyText = container.textContent ?? '';
    expect(bodyText).not.toMatch(
      /escrow|payout|webhook|callback|wallet|telebirr|cbe|hanna tadesse|refund/i,
    );
  });

  it('queries /admin/audit-events with filtering by eventType and actorId, paginates via PageResponse, and inspects selected event', async () => {
    const capturedQueries: string[] = [];

    server.use(
      http.get('/api/v1/admin/dashboard', () => HttpResponse.json(makeMetrics())),
      http.get('/api/v1/admin/audit-events', ({ request }) => {
        const url = new URL(request.url);
        capturedQueries.push(url.search);
        const eventType = url.searchParams.get('eventType') ?? '';
        const actorId = url.searchParams.get('actorId') ?? '';
        const page = Number(url.searchParams.get('page') ?? '0');

        const filtered = FEE_AUDIT_EVENTS.filter((evt) => {
          if (eventType && evt.eventType !== eventType) return false;
          if (actorId && evt.actorAccountId !== actorId) return false;
          return true;
        });

        const slice = page === 0 ? filtered.slice(0, 2) : filtered.slice(2);
        return HttpResponse.json<PageResponse<AdminActivityEvent>>({
          items: slice,
          page,
          size: 2,
          totalItems: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / 2)),
          hasNext: page === 0 && filtered.length > 2,
        });
      }),
    );

    const { user } = renderAppAt('/admin/payments', { authResponse: makeAuth('ADMIN') });

    const table = await screen.findByRole('table');
    expect(await within(table).findByText('fee-evt-1')).toBeInTheDocument();
    expect(within(table).getByText('pay-9042')).toBeInTheDocument();

    // Paginate to page 1 via PageResponse.hasNext
    await user.click(screen.getByRole('button', { name: /next/i }));
    await screen.findAllByText('fee-evt-3');
    expect(within(screen.getByRole('table')).getByText('fee-evt-3')).toBeInTheDocument();
    expect(capturedQueries.some((q) => q.includes('page=1'))).toBe(true);

    // Filter via quick chip
    await user.click(screen.getByRole('button', { name: /posting fee paid/i }));
    await waitFor(() => {
      expect(capturedQueries.some((q) => q.includes('eventType=POSTING_FEE_PAID'))).toBe(true);
    });
    const paidTable = await screen.findByRole('table');
    expect(within(paidTable).getByText('fee-evt-1')).toBeInTheDocument();
    expect(within(paidTable).queryByText('fee-evt-3')).not.toBeInTheDocument();

    // Filter via manual input + actorId
    await user.click(screen.getByRole('button', { name: /^reset$/i }));
    await user.type(screen.getByLabelText(/event type/i), 'POSTING_FEE_FAILED');
    await user.type(screen.getByLabelText(/actor account id/i), ACTOR_CUST_2);
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(
        capturedQueries.some(
          (q) =>
            q.includes('eventType=POSTING_FEE_FAILED') && q.includes(`actorId=${ACTOR_CUST_2}`),
        ),
      ).toBe(true);
    });

    await screen.findAllByText('fee-evt-3');
    await user.click(screen.getByRole('button', { name: /inspect fee-evt-3/i }));
    const inspector = screen.getByRole('complementary', { name: /posting fee event inspector/i });
    expect(within(inspector).getByText('pay-9038')).toBeInTheDocument();
    expect(within(inspector).getByRole('link', { name: /inspect actor account/i })).toHaveAttribute(
      'href',
      `/admin/users?accountId=${encodeURIComponent(ACTOR_CUST_2)}`,
    );
  });

  it('denies non-admin roles via RequireRole and surfaces ProblemAlert on ProblemDetail failures', async () => {
    const custView = renderAppAt('/admin/payments', { authResponse: makeAuth('CUSTOMER') });
    expect(await custView.findByRole('alert')).toHaveTextContent(/access denied/i);
    custView.unmount();

    const provView = renderAppAt('/admin/payments', { authResponse: makeAuth('SERVICE_PROVIDER') });
    expect(await provView.findByRole('alert')).toHaveTextContent(/access denied/i);
    provView.unmount();

    server.use(
      http.get('/api/v1/admin/dashboard', () =>
        HttpResponse.json(
          {
            title: 'Service Unavailable',
            status: 503,
            detail: 'Posting fee metrics projection is temporarily unavailable.',
            code: 'ADMIN_METRICS_UNAVAILABLE',
            requestId: 'req-pay-503',
          },
          { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.get('/api/v1/admin/audit-events', () =>
        HttpResponse.json(
          {
            title: 'Bad Request',
            status: 400,
            detail: 'Invalid actorId UUID filter.',
            code: 'INVALID_AUDIT_FILTER',
            requestId: 'req-audit-400',
          },
          { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    renderAppAt('/admin/payments', { authResponse: makeAuth('ADMIN') });

    await waitFor(() => {
      const alerts = screen.getAllByRole('alert');
      expect(alerts.some((a) => a.textContent?.includes('ADMIN_METRICS_UNAVAILABLE'))).toBe(true);
      expect(alerts.some((a) => a.textContent?.includes('req-pay-503'))).toBe(true);
      expect(alerts.some((a) => a.textContent?.includes('INVALID_AUDIT_FILTER'))).toBe(true);
      expect(alerts.some((a) => a.textContent?.includes('req-audit-400'))).toBe(true);
    });
  });
});
