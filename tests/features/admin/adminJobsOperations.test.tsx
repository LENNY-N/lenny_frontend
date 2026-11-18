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
const ACTOR_CUST = '33333333-3333-3333-3333-333333333333';
const ACTOR_PROV = '44444444-4444-4444-4444-444444444444';

function makeAdminAuth(): AuthResponse {
  const user: AccountResponse = {
    id: ADMIN_ID,
    email: 'ops@lenny.et',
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
    accessToken: 'jwt-admin-jobs',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-admin-jobs',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
  };
}

const METRICS: AdminDashboardMetrics = {
  totalCustomers: 892,
  totalProviders: 536,
  activeCategories: 24,
  averageProviderRating: 4.7,
  completedServices: 142,
  cancellationCount: 9,
  openReports: 2,
  openSupportCases: 3,
  verificationCounts: { PENDING: 6, APPROVED: 512, REJECTED: 18 },
  requestCounts: {
    DRAFT: 4,
    AWAITING_POSTING_FEE: 7,
    OPEN: 26,
    PROVIDER_SELECTED: 19,
    CANCELLED: 3,
  },
  bookingCounts: {
    CONFIRMED: 11,
    IN_PROGRESS: 12,
    COMPLETION_PENDING: 5,
    COMPLETED: 142,
    UNDER_REVIEW: 2,
    CANCELLED: 9,
  },
  postingFeeCounts: { PENDING: 4, SUCCESSFUL: 210, FAILED: 2 },
  recentActivity: [],
};

const EVENTS: AdminActivityEvent[] = [
  {
    id: 'job-evt-1',
    eventType: 'BOOKING_UNDER_REVIEW',
    actorAccountId: ACTOR_CUST,
    subjectType: 'BOOKING',
    subjectId: 'book-1024',
    occurredAt: '2026-11-18T10:05:00Z',
  },
  {
    id: 'job-evt-2',
    eventType: 'BOOKING_CONFIRMED',
    actorAccountId: ACTOR_PROV,
    subjectType: 'BOOKING',
    subjectId: 'book-1028',
    occurredAt: '2026-11-18T09:15:00Z',
  },
  {
    id: 'job-evt-3',
    eventType: 'SERVICE_REQUEST_PUBLISHED',
    actorAccountId: ACTOR_CUST,
    subjectType: 'REQUEST',
    subjectId: 'req-1031',
    occurredAt: '2026-11-18T08:30:00Z',
  },
];

describe('Admin Jobs & Bookings Operations Ledger (/admin/jobs)', () => {
  it('renders requestCounts and bookingCounts from /admin/dashboard without calling nonexistent /admin/requests or /admin/bookings endpoints and strips escrow copy', async () => {
    let nonexistentCalls = 0;

    server.use(
      http.get('/api/v1/admin/requests', () => {
        nonexistentCalls += 1;
        return HttpResponse.json({}, { status: 404 });
      }),
      http.get('/api/v1/admin/bookings', () => {
        nonexistentCalls += 1;
        return HttpResponse.json({}, { status: 404 });
      }),
      http.get('/api/v1/admin/dashboard', () => HttpResponse.json(METRICS)),
      http.get('/api/v1/admin/audit-events', () =>
        HttpResponse.json<PageResponse<AdminActivityEvent>>({
          items: EVENTS,
          page: 0,
          size: 20,
          totalItems: EVENTS.length,
          totalPages: 1,
          hasNext: false,
        }),
      ),
    );

    const { container } = renderAppAt('/admin/jobs', { authResponse: makeAdminAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: /jobs & bookings operations/i }),
    ).toBeInTheDocument();

    const kpiSection = screen.getByRole('region', {
      name: /service request and booking aggregates/i,
    });
    expect(within(kpiSection).getByText(/awaiting posting fee/i).parentElement).toHaveTextContent(
      '7',
    );
    expect(within(kpiSection).getByText(/provider selected/i).parentElement).toHaveTextContent(
      '19',
    );
    expect(within(kpiSection).getByText(/completion pending/i).parentElement).toHaveTextContent(
      '5',
    );
    expect(within(kpiSection).getByText(/under review/i).parentElement).toHaveTextContent('2');
    expect(within(kpiSection).getByText(/completed services/i).parentElement).toHaveTextContent(
      '142',
    );
    expect(within(kpiSection).getByText(/cancellations/i).parentElement).toHaveTextContent('9');
    expect(nonexistentCalls).toBe(0);

    const text = container.textContent ?? '';
    expect(text).not.toMatch(/telebirr escrow|escrow funded|escrow release|wallet|payout/i);
  });

  it('filters and paginates /admin/audit-events by eventType and actorId, inspects event detail, and links UNDER_REVIEW bookings to /admin/support', async () => {
    const capturedQueries: string[] = [];

    server.use(
      http.get('/api/v1/admin/dashboard', () => HttpResponse.json(METRICS)),
      http.get('/api/v1/admin/audit-events', ({ request }) => {
        const url = new URL(request.url);
        capturedQueries.push(url.search);
        const eventType = url.searchParams.get('eventType') ?? '';
        const actorId = url.searchParams.get('actorId') ?? '';
        const page = Number(url.searchParams.get('page') ?? '0');

        const filtered = EVENTS.filter((evt) => {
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

    const { user } = renderAppAt('/admin/jobs', { authResponse: makeAdminAuth() });

    const table = await screen.findByRole('table');
    expect(await within(table).findByText('job-evt-1')).toBeInTheDocument();
    expect(within(table).getByText('book-1024')).toBeInTheDocument();

    // Selecting UNDER_REVIEW booking event shows support moderation quick link
    const inspector = screen.getByRole('complementary', { name: /audit event inspector/i });
    await user.click(screen.getByRole('button', { name: /inspect job-evt-1/i }));
    expect(
      within(inspector).getByRole('link', { name: /open support & moderation/i }),
    ).toHaveAttribute('href', '/admin/support');

    // Pagination Next (eventsLoading swaps table for Skeleton then mounts updated table)
    await user.click(screen.getByRole('button', { name: /next/i }));
    await screen.findAllByText('job-evt-3');
    expect(within(screen.getByRole('table')).getByText('job-evt-3')).toBeInTheDocument();
    expect(capturedQueries.some((q) => q.includes('page=1'))).toBe(true);

    // Filter by eventType and actorId
    await user.type(screen.getByLabelText(/event type/i), 'BOOKING_CONFIRMED');
    await user.type(screen.getByLabelText(/actor account id/i), ACTOR_PROV);
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(
        capturedQueries.some(
          (q) => q.includes('eventType=BOOKING_CONFIRMED') && q.includes(`actorId=${ACTOR_PROV}`),
        ),
      ).toBe(true);
    });
    await screen.findAllByText('job-evt-2');
    const filteredTable = screen.getByRole('table');
    expect(within(filteredTable).getByText('job-evt-2')).toBeInTheDocument();
    expect(within(filteredTable).queryByText('job-evt-1')).not.toBeInTheDocument();
  });

  it('surfaces ProblemAlert when admin dashboard or audit events return ProblemDetail', async () => {
    server.use(
      http.get('/api/v1/admin/dashboard', () =>
        HttpResponse.json(
          {
            title: 'Service Unavailable',
            status: 503,
            detail: 'Metrics store unavailable.',
            code: 'ADMIN_METRICS_UNAVAILABLE',
            requestId: 'req-jobs-503',
          },
          { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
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

    renderAppAt('/admin/jobs', { authResponse: makeAdminAuth() });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('ADMIN_METRICS_UNAVAILABLE');
    expect(alert).toHaveTextContent('req-jobs-503');
  });
});
