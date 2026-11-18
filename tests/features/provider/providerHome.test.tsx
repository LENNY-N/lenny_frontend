import { delay, http, HttpResponse } from 'msw';
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  PageResponse,
  ProviderAvailabilityResponse,
  ProviderBookingResponse,
  ProviderInvitationResponse,
  ProviderOnboardingStatusResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

function makeProviderAuth(overrides: Partial<AccountResponse> = {}): AuthResponse {
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-provider-home',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-provider-home',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user: {
      id: 'acc-prov-0001',
      email: 'abebe.provider@example.test',
      phone: '+251911234567',
      status: 'ACTIVE',
      roles: ['SERVICE_PROVIDER'],
      contactVerification: { emailVerified: true, phoneVerified: true },
      marketplaceVerifications: [{ role: 'SERVICE_PROVIDER', status: 'APPROVED' }],
      createdAt: '2026-11-01T08:00:00Z',
      updatedAt: '2026-11-01T08:00:00Z',
      ...overrides,
    },
  };
}

function makeOnboarding(
  overrides: Partial<ProviderOnboardingStatusResponse> = {},
): ProviderOnboardingStatusResponse {
  return {
    accountStatus: 'ACTIVE',
    role: 'SERVICE_PROVIDER',
    setupStatus: 'COMPLETE',
    setupComplete: true,
    verificationStatus: 'APPROVED',
    verificationSubmittedAt: '2026-11-10T08:00:00Z',
    marketplaceEligible: true,
    contactVerification: { emailVerified: true, phoneVerified: true },
    requirements: {
      fullNameProvided: true,
      professionalProfileProvided: true,
      requiredContactVerified: true,
    },
    ...overrides,
  };
}

const SAMPLE_BOOKINGS: ProviderBookingResponse[] = [
  {
    id: 'book-prov-1',
    requestId: 'req-prov-1',
    proposalId: 'prop-prov-1',
    providerId: 'acc-prov-0001',
    customerId: 'acc-cust-1',
    customerPhone: '+251911000001',
    status: 'IN_PROGRESS',
    agreedPrice: 1200,
    currency: 'ETB',
    description: 'Kitchen Sink Leak Repair',
    generalArea: 'Bole',
    exactLocation: 'Bole Medhanialem, House 14',
    scheduledStart: '2026-11-20T09:00:00+03:00',
    scheduledEnd: '2026-11-20T12:00:00+03:00',
    confirmedAt: '2026-11-17T08:00:00Z',
    startedAt: '2026-11-20T09:05:00+03:00',
    providerReportedCompleteAt: null,
    completedAt: null,
    cancelledAt: null,
    cancellationReason: null,
    statusHistory: [],
  },
  {
    id: 'book-prov-2',
    requestId: 'req-prov-2',
    proposalId: 'prop-prov-2',
    providerId: 'acc-prov-0001',
    customerId: 'acc-cust-2',
    customerPhone: '+251911000002',
    status: 'CONFIRMED',
    agreedPrice: 2500,
    currency: 'ETB',
    description: 'Bathroom Pipe Installation',
    generalArea: 'Yeka',
    exactLocation: 'Yeka CMC, Block 8',
    scheduledStart: '2026-11-22T10:00:00+03:00',
    scheduledEnd: '2026-11-22T14:00:00+03:00',
    confirmedAt: '2026-11-18T08:00:00Z',
    startedAt: null,
    providerReportedCompleteAt: null,
    completedAt: null,
    cancelledAt: null,
    cancellationReason: null,
    statusHistory: [],
  },
  {
    id: 'book-prov-3',
    requestId: 'req-prov-3',
    proposalId: 'prop-prov-3',
    providerId: 'acc-prov-0001',
    customerId: 'acc-cust-3',
    customerPhone: '+251911000003',
    status: 'COMPLETED',
    agreedPrice: 950,
    currency: 'ETB',
    description: 'Completed Heater Valve Calibration',
    generalArea: 'Kirkos',
    exactLocation: 'Kirkos Kazanchis, Unit 3',
    scheduledStart: '2026-11-10T10:00:00+03:00',
    scheduledEnd: '2026-11-10T12:00:00+03:00',
    confirmedAt: '2026-11-09T08:00:00Z',
    startedAt: '2026-11-10T10:00:00+03:00',
    providerReportedCompleteAt: '2026-11-10T11:45:00+03:00',
    completedAt: '2026-11-10T12:00:00+03:00',
    cancelledAt: null,
    cancellationReason: null,
    statusHistory: [],
  },
  {
    id: 'book-prov-4',
    requestId: 'req-prov-4',
    proposalId: 'prop-prov-4',
    providerId: 'acc-prov-0001',
    customerId: 'acc-cust-4',
    customerPhone: '+251911000004',
    status: 'CANCELLED',
    agreedPrice: 700,
    currency: 'ETB',
    description: 'Cancelled Balcony Drain Unclogging',
    generalArea: 'Arada',
    exactLocation: 'Arada Piassa, Apt 2',
    scheduledStart: '2026-11-11T14:00:00+03:00',
    scheduledEnd: '2026-11-11T16:00:00+03:00',
    confirmedAt: '2026-11-10T08:00:00Z',
    startedAt: null,
    providerReportedCompleteAt: null,
    completedAt: null,
    cancelledAt: '2026-11-11T09:00:00Z',
    cancellationReason: 'Customer rescheduled travel',
    statusHistory: [],
  },
];

const SAMPLE_INVITATIONS: ProviderInvitationResponse[] = [
  {
    invitationId: 'inv-prov-1',
    requestId: 'req-inv-1',
    categoryId: 'cat-1111',
    invitationStatus: 'PENDING',
    description: 'Kitchen Tap Replacement in Megenagna',
    generalArea: 'Yeka',
    preferredDate: '2026-11-25',
    preferredStartTime: '09:00',
    preferredEndTime: '12:00',
    budgetMin: 800,
    budgetMax: 1200,
    urgency: 'NORMAL',
    specialInstructions: null,
    attachments: [],
    createdAt: '2026-11-18T08:00:00Z',
  },
  {
    invitationId: 'inv-prov-2',
    requestId: 'req-inv-2',
    categoryId: 'cat-1111',
    invitationStatus: 'ACCEPTED',
    description: 'Water Tank Float Valve Inspection',
    generalArea: 'Bole',
    preferredDate: '2026-11-26',
    preferredStartTime: '14:00',
    preferredEndTime: '17:00',
    budgetMin: 600,
    budgetMax: 900,
    urgency: 'FLEXIBLE',
    specialInstructions: 'Call guard at gate.',
    attachments: [],
    createdAt: '2026-11-17T11:00:00Z',
  },
];

const SAMPLE_AVAILABILITY: ProviderAvailabilityResponse = {
  available: true,
  ranges: [
    { id: 'rng-1', dayOfWeek: 'MONDAY', startTime: '08:00:00', endTime: '17:00:00' },
    { id: 'rng-2', dayOfWeek: 'WEDNESDAY', startTime: '09:00:00', endTime: '13:00:00' },
  ],
  updatedAt: '2026-11-18T08:00:00Z',
};

describe('Provider Home Dashboard (/provider)', () => {
  it('renders onboarding & marketplace eligibility gate banner accurately when setupComplete is true and verificationStatus is PENDING', async () => {
    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(
          makeOnboarding({
            setupComplete: true,
            verificationStatus: 'PENDING',
            marketplaceEligible: false,
          }),
        ),
      ),
      http.get('/api/v1/providers/me/bookings', () =>
        HttpResponse.json({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        } satisfies PageResponse<ProviderBookingResponse>),
      ),
      http.get('/api/v1/providers/me/invitations', () =>
        HttpResponse.json({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        } satisfies PageResponse<ProviderInvitationResponse>),
      ),
      http.get('/api/v1/providers/me/availability', () =>
        HttpResponse.json(SAMPLE_AVAILABILITY),
      ),
    );

    const { container } = renderAppAt('/provider', {
      authResponse: makeProviderAuth(),
    });

    const banner = await screen.findByRole('region', { name: /marketplace readiness/i });
    expect(banner).toHaveTextContent(/setup complete/i);
    expect(banner).toHaveTextContent(/marketplace eligibility:\s*pending/i);
    expect(banner).toHaveTextContent(/not yet eligible for public discovery or marketplace jobs until admin approval/i);
    expect(within(banner).getByRole('link', { name: /view verification status/i })).toHaveAttribute(
      'href',
      '/onboarding/complete',
    );
    expect(container.textContent ?? '').not.toMatch(/background check|government database/i);
  });

  it('never renders any Escrow or Telebirr Escrow text and retains COMPLETED and CANCELLED rows permanently in History', async () => {
    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(makeOnboarding()),
      ),
      http.get('/api/v1/providers/me/bookings', () =>
        HttpResponse.json({
          items: SAMPLE_BOOKINGS,
          page: 0,
          size: 20,
          totalItems: SAMPLE_BOOKINGS.length,
          totalPages: 1,
          hasNext: false,
        } satisfies PageResponse<ProviderBookingResponse>),
      ),
      http.get('/api/v1/providers/me/invitations', () =>
        HttpResponse.json({
          items: SAMPLE_INVITATIONS,
          page: 0,
          size: 20,
          totalItems: SAMPLE_INVITATIONS.length,
          totalPages: 1,
          hasNext: false,
        } satisfies PageResponse<ProviderInvitationResponse>),
      ),
      http.get('/api/v1/providers/me/availability', () =>
        HttpResponse.json(SAMPLE_AVAILABILITY),
      ),
    );

    const { user, container } = renderAppAt('/provider', {
      authResponse: makeProviderAuth(),
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: /welcome back/i }),
    ).toBeInTheDocument();

    // Zero escrow/wallet/payout copy anywhere in the rendered DOM
    const fullText = container.textContent ?? '';
    expect(fullText).not.toMatch(/escrow|telebirr|wallet|payout/i);

    // Active bookings tab shows IN_PROGRESS and CONFIRMED bookings with ETB formatting
    expect(screen.getByText('Kitchen Sink Leak Repair')).toBeInTheDocument();
    expect(screen.getByText('ETB 1,200')).toBeInTheDocument();
    expect(screen.getByText('Bathroom Pipe Installation')).toBeInTheDocument();
    expect(screen.getByText('ETB 2,500')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /view booking/i })[0]).toHaveAttribute(
      'href',
      '/provider/bookings/book-prov-1',
    );

    // Availability summary card at bottom
    expect(screen.getByRole('heading', { name: /your availability/i })).toBeInTheDocument();
    expect(screen.getByText(/2 weekly slots/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /manage availability/i })).toHaveAttribute(
      'href',
      '/provider/availability',
    );

    // Switch to Direct Invitations tab
    await user.click(screen.getByRole('tab', { name: /direct invitations/i }));
    expect(screen.getByText('Kitchen Tap Replacement in Megenagna')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /review invitation/i })[0]).toHaveAttribute(
      'href',
      '/provider/invitations/inv-prov-1',
    );

    // Switch to History tab and confirm COMPLETED + CANCELLED bookings remain permanently
    await user.click(screen.getByRole('tab', { name: /history/i }));
    expect(screen.getByText('Completed Heater Valve Calibration')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Balcony Drain Unclogging')).toBeInTheDocument();
    expect(screen.queryByText('Kitchen Sink Leak Repair')).not.toBeInTheDocument();
  });

  it('paginates bookings and invitations cleanly using PageResponse.items and hasNext', async () => {
    const requestedBookingPages: string[] = [];
    const requestedInvitationPages: string[] = [];

    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(makeOnboarding()),
      ),
      http.get('/api/v1/providers/me/bookings', ({ request }) => {
        const url = new URL(request.url);
        const page = url.searchParams.get('page') ?? '0';
        requestedBookingPages.push(page);
        if (page === '1') {
          return HttpResponse.json({
            items: [SAMPLE_BOOKINGS[1]!],
            page: 1,
            size: 20,
            totalItems: 2,
            totalPages: 2,
            hasNext: false,
          } satisfies PageResponse<ProviderBookingResponse>);
        }
        return HttpResponse.json({
          items: [SAMPLE_BOOKINGS[0]!],
          page: 0,
          size: 20,
          totalItems: 2,
          totalPages: 2,
          hasNext: true,
        } satisfies PageResponse<ProviderBookingResponse>);
      }),
      http.get('/api/v1/providers/me/invitations', ({ request }) => {
        const url = new URL(request.url);
        const page = url.searchParams.get('page') ?? '0';
        requestedInvitationPages.push(page);
        if (page === '1') {
          return HttpResponse.json({
            items: [SAMPLE_INVITATIONS[1]!],
            page: 1,
            size: 20,
            totalItems: 2,
            totalPages: 2,
            hasNext: false,
          } satisfies PageResponse<ProviderInvitationResponse>);
        }
        return HttpResponse.json({
          items: [SAMPLE_INVITATIONS[0]!],
          page: 0,
          size: 20,
          totalItems: 2,
          totalPages: 2,
          hasNext: true,
        } satisfies PageResponse<ProviderInvitationResponse>);
      }),
      http.get('/api/v1/providers/me/availability', () =>
        HttpResponse.json(SAMPLE_AVAILABILITY),
      ),
    );

    const { user } = renderAppAt('/provider', {
      authResponse: makeProviderAuth(),
    });

    expect(await screen.findByText('Kitchen Sink Leak Repair')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /load more bookings/i }));
    await waitFor(() => {
      expect(requestedBookingPages).toContain('1');
      expect(screen.getByText('Bathroom Pipe Installation')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: /direct invitations/i }));
    expect(screen.getByText('Kitchen Tap Replacement in Megenagna')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /load more invitations/i }));
    await waitFor(() => {
      expect(requestedInvitationPages).toContain('1');
      expect(screen.getByText('Water Tank Float Valve Inspection')).toBeInTheDocument();
    });
  });

  it('renders loading skeleton and ProblemAlert with Retry when API fails, plus incomplete setup & REJECTED banners', async () => {
    let failOnce = true;
    server.use(
      http.get('/api/v1/providers/me/onboarding', async () => {
        await delay(40);
        if (failOnce) {
          failOnce = false;
          return HttpResponse.json(
            {
              title: 'Service Unavailable',
              status: 503,
              detail: 'Temporary provider dashboard outage.',
              code: 'SERVICE_UNAVAILABLE',
              requestId: 'req-prov-503',
            },
            { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return HttpResponse.json(
          makeOnboarding({
            setupComplete: false,
            verificationStatus: 'REJECTED',
            marketplaceEligible: false,
          }),
        );
      }),
      http.get('/api/v1/providers/me/bookings', () =>
        HttpResponse.json({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/providers/me/invitations', () =>
        HttpResponse.json({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/providers/me/availability', () =>
        HttpResponse.json(SAMPLE_AVAILABILITY),
      ),
    );

    const { user } = renderAppAt('/provider', {
      authResponse: makeProviderAuth(),
    });

    expect(
      screen.getByRole('status', { name: /loading provider dashboard/i }),
    ).toBeInTheDocument();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/SERVICE_UNAVAILABLE/i);
    expect(alert).toHaveTextContent(/req-prov-503/i);

    await user.click(screen.getByRole('button', { name: /retry/i }));

    const banner = await screen.findByRole('region', { name: /marketplace readiness/i });
    expect(within(banner).getByRole('link', { name: /complete profile setup/i })).toHaveAttribute(
      'href',
      '/provider/onboarding/profile',
    );
  });
});
