import { screen, waitFor } from '@testing-library/react';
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
const ACTOR_1 = '11111111-1111-1111-1111-111111111111';
const ACTOR_2 = '22222222-2222-2222-2222-222222222222';

function makeAuth(role: 'ADMIN' | 'CUSTOMER' | 'SERVICE_PROVIDER' = 'ADMIN'): AuthResponse {
  const user: AccountResponse = {
    id: ADMIN_ID,
    email: role === 'ADMIN' ? 'ops.lead@lenny.et' : `${role.toLowerCase()}@example.test`,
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
    accessToken: `jwt-${role.toLowerCase()}-1`,
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: `ref-${role.toLowerCase()}-1`,
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
  };
}

function makeMetrics(overrides: Partial<AdminDashboardMetrics> = {}): AdminDashboardMetrics {
  return {
    totalCustomers: 892,
    totalProviders: 536,
    activeCategories: 24,
    averageProviderRating: null,
    completedServices: 314,
    cancellationCount: 17,
    openReports: 4,
    openSupportCases: 3,
    verificationCounts: {
      PENDING: 6,
      APPROVED: 512,
      REJECTED: 18,
    },
    requestCounts: {
      DRAFT: 5,
      AWAITING_POSTING_FEE: 9,
      OPEN: 26,
      PROVIDER_SELECTED: 14,
      CANCELLED: 8,
    },
    bookingCounts: {
      CONFIRMED: 11,
      IN_PROGRESS: 12,
      COMPLETION_PENDING: 4,
      COMPLETED: 314,
      UNDER_REVIEW: 2,
      CANCELLED: 17,
    },
    postingFeeCounts: {
      PENDING: 5,
      SUCCESSFUL: 842,
      FAILED: 12,
    },
    recentActivity: [
      {
        id: 'evt-preview-1',
        eventType: 'VERIFICATION_SUBMITTED',
        actorAccountId: ACTOR_1,
        subjectType: 'VERIFICATION',
        subjectId: 'ver-9402',
        occurredAt: '2026-11-18T08:20:00Z',
      },
    ],
    ...overrides,
  };
}

const AUDIT_EVENTS: AdminActivityEvent[] = [
  {
    id: 'evt-1001',
    eventType: 'VERIFICATION_SUBMITTED',
    actorAccountId: ACTOR_1,
    subjectType: 'VERIFICATION',
    subjectId: 'ver-9402',
    occurredAt: '2026-11-18T08:20:00Z',
  },
  {
    id: 'evt-1002',
    eventType: 'BOOKING_CONFIRMED',
    actorAccountId: ACTOR_2,
    subjectType: 'BOOKING',
    subjectId: 'book-1024',
    occurredAt: '2026-11-18T07:45:00Z',
  },
  {
    id: 'evt-1003',
    eventType: 'ACCOUNT_STATUS_CHANGED',
    actorAccountId: ADMIN_ID,
    subjectType: 'ACCOUNT',
    subjectId: ACTOR_2,
    occurredAt: '2026-11-17T16:10:00Z',
  },
];

describe('Admin Dashboard Overview (/admin)', () => {
  it('renders AdminDashboardMetrics aggregates, displays Unrated when averageProviderRating is null, and strips escrow/mediation/hardcoded names', async () => {
    server.use(
      http.get('/api/v1/admin/dashboard', () => HttpResponse.json(makeMetrics())),
      http.get('/api/v1/admin/audit-events', () =>
        HttpResponse.json<PageResponse<AdminActivityEvent>>({
          items: AUDIT_EVENTS,
          page: 0,
          size: 20,
          totalItems: AUDIT_EVENTS.length,
          totalPages: 1,
          hasNext: false,
        }),
      ),
    );

    const { container } = renderAppAt('/admin', { authResponse: makeAuth('ADMIN') });

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(/ops\.lead/i);
    expect(screen.getByText('1,428')).toBeInTheDocument();
    expect(screen.getByText(/892\s+customers/i)).toBeInTheDocument();
    expect(screen.getByText(/536\s+providers/i)).toBeInTheDocument();
    expect(screen.getByText('314')).toBeInTheDocument();
    expect(screen.getByText('17')).toBeInTheDocument();
    expect(screen.getByText(/open reports/i).parentElement).toHaveTextContent('4');
    expect(screen.getByText(/open support cases/i).parentElement).toHaveTextContent('3');
    expect(screen.getByText(/active categories/i).parentElement).toHaveTextContent('24');
    expect(screen.getByText(/^unrated$/i)).toBeInTheDocument();
    expect(screen.getByText(/512\s+approved/i)).toBeInTheDocument();
    expect(screen.getByText(/842\s+successful/i)).toBeInTheDocument();

    const bodyText = container.textContent ?? '';
    expect(bodyText).not.toMatch(/escrow|mediation|wallet|payout|hanna tadesse|welcome back, hanna/i);
  });

  it('renders numeric averageProviderRating when present and filters/paginates GET /api/v1/admin/audit-events by eventType and actorId', async () => {
    const capturedQueries: string[] = [];

    server.use(
      http.get('/api/v1/admin/dashboard', () =>
        HttpResponse.json(makeMetrics({ averageProviderRating: 4.8 })),
      ),
      http.get('/api/v1/admin/audit-events', ({ request }) => {
        const url = new URL(request.url);
        capturedQueries.push(url.search);
        const eventType = url.searchParams.get('eventType') ?? '';
        const actorId = url.searchParams.get('actorId') ?? '';
        const page = Number(url.searchParams.get('page') ?? '0');

        const filtered = AUDIT_EVENTS.filter((evt) => {
          if (eventType && evt.eventType !== eventType) return false;
          if (actorId && evt.actorAccountId !== actorId) return false;
          return true;
        });

        const pageItems = page === 0 ? filtered.slice(0, 2) : filtered.slice(2);
        return HttpResponse.json<PageResponse<AdminActivityEvent>>({
          items: pageItems,
          page,
          size: 2,
          totalItems: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / 2)),
          hasNext: page === 0 && filtered.length > 2,
        });
      }),
    );

    const { user } = renderAppAt('/admin', { authResponse: makeAuth('ADMIN') });

    expect(await screen.findByText('4.8')).toBeInTheDocument();
    expect(screen.getByText('evt-1001')).toBeInTheDocument();
    expect(screen.getByText('evt-1002')).toBeInTheDocument();

    // Paginate to page 1 via PageResponse.hasNext
    await user.click(screen.getByRole('button', { name: /next/i }));
    expect(await screen.findByText('evt-1003')).toBeInTheDocument();
    expect(capturedQueries.some((q) => q.includes('page=1'))).toBe(true);

    // Filter by eventType and actorId
    await user.type(screen.getByLabelText(/event type/i), 'BOOKING_CONFIRMED');
    await user.type(screen.getByLabelText(/actor account id/i), ACTOR_2);
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(
        capturedQueries.some(
          (q) => q.includes('eventType=BOOKING_CONFIRMED') && q.includes(`actorId=${ACTOR_2}`),
        ),
      ).toBe(true);
    });
    expect(screen.getByText('evt-1002')).toBeInTheDocument();
    expect(screen.queryByText('evt-1001')).not.toBeInTheDocument();
  });

  it('denies non-admin roles via RequireRole and surfaces ProblemAlert on backend errors', async () => {
    const custView = renderAppAt('/admin', { authResponse: makeAuth('CUSTOMER') });
    expect(await custView.findByRole('alert')).toHaveTextContent(/access denied/i);
    custView.unmount();

    const provView = renderAppAt('/admin', { authResponse: makeAuth('SERVICE_PROVIDER') });
    expect(await provView.findByRole('alert')).toHaveTextContent(/access denied/i);
    provView.unmount();

    server.use(
      http.get('/api/v1/admin/dashboard', () =>
        HttpResponse.json(
          {
            title: 'Forbidden',
            status: 403,
            detail: 'Administrator role required.',
            code: 'security.access_denied',
            requestId: 'req-adm-403',
          },
          { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.get('/api/v1/admin/audit-events', () =>
        HttpResponse.json<PageResponse<AdminActivityEvent>>({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
    );

    renderAppAt('/admin', { authResponse: makeAuth('ADMIN') });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('security.access_denied');
    expect(alert).toHaveTextContent('req-adm-403');
  });
});
