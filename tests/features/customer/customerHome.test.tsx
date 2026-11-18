import { delay, http, HttpResponse } from 'msw';
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  CategoryResponse,
  CustomerBookingResponse,
  CustomerOnboardingStatusResponse,
  CustomerProfileResponse,
  CustomerServiceRequestResponse,
  NotificationResponse,
  PageResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

function makeCustomerAuth(overrides: Partial<AccountResponse> = {}): AuthResponse {
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-customer-home',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-customer-home',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user: {
      id: 'acc-cust-0001',
      email: 'sara.tadesse@example.test',
      phone: null,
      status: 'ACTIVE',
      roles: ['CUSTOMER'],
      contactVerification: { emailVerified: true, phoneVerified: false },
      marketplaceVerifications: [{ role: 'CUSTOMER', status: 'PENDING' }],
      createdAt: '2026-11-01T08:00:00Z',
      updatedAt: '2026-11-01T08:00:00Z',
      ...overrides,
    },
  };
}

function makeOnboarding(
  overrides: Partial<CustomerOnboardingStatusResponse> = {},
): CustomerOnboardingStatusResponse {
  return {
    accountStatus: 'ACTIVE',
    role: 'CUSTOMER',
    setupStatus: 'COMPLETE',
    setupComplete: true,
    verificationStatus: 'APPROVED',
    verificationSubmittedAt: '2026-11-10T08:00:00Z',
    marketplaceEligible: true,
    contactVerification: { emailVerified: true, phoneVerified: true },
    requirements: {
      fullNameProvided: true,
      preferredLanguageSelected: true,
      requiredContactVerified: true,
      serviceAreaSelected: true,
    },
    ...overrides,
  };
}

const SAMPLE_CATEGORIES: CategoryResponse[] = [
  {
    id: 'cat-1111',
    name: { en: 'Plumbing', am: 'የቧንቧ ስራ' },
    description: 'Pipes and leaks',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 'cat-2222',
    name: { en: 'Electrical', am: 'የኤሌክትሪክ ስራ' },
    description: 'Wiring and lighting',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
];

const SAMPLE_REQUESTS: PageResponse<CustomerServiceRequestResponse> = {
  items: [
    {
      id: 'req-1111',
      type: 'JOB_POSTING',
      status: 'OPEN',
      categoryId: 'cat-1111',
      providerId: null,
      invitationStatus: null,
      description: 'Repair leaking kitchen sink pipe in Bole Apartment 4B',
      generalArea: 'Bole',
      exactLocation: 'Bole Rwanda Street, Apt 4B',
      preferredDate: '2026-11-22',
      preferredStartTime: '09:00',
      preferredEndTime: '12:00',
      budgetMin: 600,
      budgetMax: 1200,
      urgency: 'NORMAL',
      specialInstructions: null,
      postingFeeRequired: true,
      published: true,
      attachments: [],
      cancelledAt: null,
      createdAt: '2026-11-17T08:00:00Z',
      updatedAt: '2026-11-17T08:00:00Z',
    },
  ],
  page: 0,
  size: 6,
  totalItems: 1,
  totalPages: 1,
  hasNext: false,
};

const SAMPLE_BOOKINGS: PageResponse<CustomerBookingResponse> = {
  items: [
    {
      id: 'book-2222',
      requestId: 'req-2222',
      proposalId: 'prop-2222',
      providerId: 'prov-2222',
      status: 'CONFIRMED',
      agreedPrice: 1250,
      currency: 'ETB',
      description: 'Circuit breaker panel inspection and switch replacement',
      generalArea: 'Bole',
      exactLocation: 'Bole Medhanialem, House 12',
      scheduledStart: '2026-11-21T10:00:00+03:00',
      scheduledEnd: '2026-11-21T12:00:00+03:00',
      confirmedAt: '2026-11-17T11:00:00Z',
      startedAt: null,
      providerReportedCompleteAt: null,
      completedAt: null,
      cancelledAt: null,
      cancellationReason: null,
      statusHistory: [],
    },
  ],
  page: 0,
  size: 6,
  totalItems: 1,
  totalPages: 1,
  hasNext: false,
};

const SAMPLE_NOTIFICATIONS: PageResponse<NotificationResponse> = {
  items: [
    {
      id: 'notif-1',
      type: 'BOOKING_CONFIRMED',
      title: 'Booking confirmed',
      message: 'Your electrical inspection is scheduled for Nov 21.',
      relatedEntityType: 'BOOKING',
      relatedEntityId: 'book-2222',
      createdAt: '2026-11-18T07:30:00Z',
      readAt: null,
    },
  ],
  page: 0,
  size: 5,
  totalItems: 1,
  totalPages: 1,
  hasNext: false,
};

describe('Customer Home Dashboard (/customer)', () => {
  it('renders onboarding readiness checklist banner when setupComplete is false or marketplaceEligible is false (even when setupComplete is true)', async () => {
    let currentOnboarding = makeOnboarding({
      setupStatus: 'IN_PROGRESS',
      setupComplete: false,
      verificationStatus: 'PENDING',
      marketplaceEligible: false,
      contactVerification: { emailVerified: true, phoneVerified: false },
      requirements: {
        fullNameProvided: true,
        preferredLanguageSelected: true,
        requiredContactVerified: true,
        serviceAreaSelected: false,
      },
    });

    server.use(
      http.get('/api/v1/customers/me/onboarding', () => HttpResponse.json(currentOnboarding)),
      http.get('/api/v1/customers/me/profile', () =>
        HttpResponse.json<CustomerProfileResponse>({
          accountId: 'acc-cust-0001',
          email: 'sara.tadesse@example.test',
          emailVerified: true,
          fullName: 'Sara Tadesse',
          phone: null,
          phoneVerified: false,
          preferredLanguage: 'EN',
          profilePhotoUrl: null,
          serviceAreaId: 'bole',
          serviceAreaName: 'Bole',
          setupComplete: false,
          createdAt: '2026-11-01T08:00:00Z',
          updatedAt: '2026-11-01T08:00:00Z',
        }),
      ),
      http.get('/api/v1/customers/me/requests', () => HttpResponse.json(SAMPLE_REQUESTS)),
      http.get('/api/v1/customers/me/bookings', () => HttpResponse.json(SAMPLE_BOOKINGS)),
      http.get('/api/v1/categories', () => HttpResponse.json(SAMPLE_CATEGORIES)),
      http.get('/api/v1/me/notifications', () => HttpResponse.json(SAMPLE_NOTIFICATIONS)),
    );

    const { unmount } = renderAppAt('/customer', { authResponse: makeCustomerAuth() });

    const setupBanner = await screen.findByRole('region', { name: /account readiness/i });
    expect(within(setupBanner).getByText(/complete your profile setup/i)).toBeInTheDocument();
    expect(within(setupBanner).getByRole('link', { name: /complete profile/i })).toHaveAttribute(
      'href',
      '/customer/onboarding/profile',
    );
    unmount();

    // Even when setupComplete === true, marketplaceEligible === false shows distinct verification banner
    currentOnboarding = makeOnboarding({
      setupStatus: 'COMPLETE',
      setupComplete: true,
      verificationStatus: 'PENDING',
      verificationSubmittedAt: '2026-11-18T08:00:00Z',
      marketplaceEligible: false,
    });

    renderAppAt('/customer', { authResponse: makeCustomerAuth() });

    const verifyBanner = await screen.findByRole('region', { name: /account readiness/i });
    expect(within(verifyBanner).getByText(/marketplace verification pending/i)).toBeInTheDocument();
    expect(
      within(verifyBanner).getByRole('link', { name: /review verification/i }),
    ).toHaveAttribute('href', '/customer/onboarding/verification');
  });

  it('handles 404 on /customers/me/profile gracefully for brand-new customers and routes CTA to /customer/onboarding/profile', async () => {
    server.use(
      http.get('/api/v1/customers/me/onboarding', () =>
        HttpResponse.json(
          makeOnboarding({
            setupStatus: 'NOT_STARTED',
            setupComplete: false,
            verificationStatus: 'PENDING',
            verificationSubmittedAt: null,
            marketplaceEligible: false,
            requirements: {
              fullNameProvided: false,
              preferredLanguageSelected: false,
              requiredContactVerified: true,
              serviceAreaSelected: false,
            },
          }),
        ),
      ),
      http.get('/api/v1/customers/me/profile', () =>
        HttpResponse.json(
          { title: 'Not Found', status: 404, detail: 'Customer profile not created yet.' },
          { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.get('/api/v1/customers/me/requests', () =>
        HttpResponse.json<PageResponse<CustomerServiceRequestResponse>>({
          items: [],
          page: 0,
          size: 6,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/customers/me/bookings', () =>
        HttpResponse.json<PageResponse<CustomerBookingResponse>>({
          items: [],
          page: 0,
          size: 6,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/categories', () => HttpResponse.json(SAMPLE_CATEGORIES)),
      http.get('/api/v1/me/notifications', () =>
        HttpResponse.json<PageResponse<NotificationResponse>>({
          items: [],
          page: 0,
          size: 5,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
    );

    renderAppAt('/customer', { authResponse: makeCustomerAuth() });

    expect(
      await screen.findByRole('heading', { level: 1, name: /sara\.tadesse/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /complete profile/i })).toHaveAttribute(
      'href',
      '/customer/onboarding/profile',
    );
    expect(screen.getByText(/no active jobs or bookings yet/i)).toBeInTheDocument();
  });

  it('renders loading skeletons, active requests & bookings using PageResponse.items with ETB formatting, bilingual categories, notifications badge, and zero excluded escrow copy', async () => {
    server.use(
      http.get('/api/v1/customers/me/onboarding', async () => {
        await delay(60);
        return HttpResponse.json(makeOnboarding());
      }),
      http.get('/api/v1/customers/me/profile', () =>
        HttpResponse.json<CustomerProfileResponse>({
          accountId: 'acc-cust-0001',
          email: 'sara.tadesse@example.test',
          emailVerified: true,
          fullName: 'Sara Tadesse',
          phone: '+251911234567',
          phoneVerified: true,
          preferredLanguage: 'EN',
          profilePhotoUrl: null,
          serviceAreaId: 'bole',
          serviceAreaName: 'Bole',
          setupComplete: true,
          createdAt: '2026-11-01T08:00:00Z',
          updatedAt: '2026-11-01T08:00:00Z',
        }),
      ),
      http.get('/api/v1/customers/me/requests', () => HttpResponse.json(SAMPLE_REQUESTS)),
      http.get('/api/v1/customers/me/bookings', () => HttpResponse.json(SAMPLE_BOOKINGS)),
      http.get('/api/v1/categories', () => HttpResponse.json(SAMPLE_CATEGORIES)),
      http.get('/api/v1/me/notifications', () => HttpResponse.json(SAMPLE_NOTIFICATIONS)),
    );

    const { user, container } = renderAppAt('/customer', { authResponse: makeCustomerAuth() });

    expect(screen.getByRole('status', { name: /loading customer dashboard/i })).toBeInTheDocument();

    expect(
      await screen.findByRole('heading', { level: 1, name: /sara tadesse/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/what service do you need today\?/i)).toBeInTheDocument();
    const welcomeSection = screen
      .getByRole('heading', { level: 1, name: /sara tadesse/i })
      .closest('section')!;
    expect(within(welcomeSection).getByText('Bole')).toBeInTheDocument();

    // Primary action cards
    expect(screen.getByRole('link', { name: /find a provider/i })).toHaveAttribute(
      'href',
      '/providers',
    );
    expect(screen.getByRole('link', { name: /post a job/i })).toHaveAttribute(
      'href',
      '/customer/requests/new',
    );

    // Active booking & request items rendered from PageResponse.items
    expect(
      screen.getByText(/circuit breaker panel inspection and switch replacement/i),
    ).toBeInTheDocument();
    expect(screen.getByText('ETB 1,250')).toBeInTheDocument();
    expect(
      screen.getByText(/repair leaking kitchen sink pipe in bole apartment 4b/i),
    ).toBeInTheDocument();

    // Category cards link to /providers?categoryId=...
    const plumbingLink = screen.getByRole('link', { name: /plumbing/i });
    expect(plumbingLink).toHaveAttribute('href', '/providers?categoryId=cat-1111');

    // Notifications preview & unread badge in ParticipantShell
    expect(screen.getByText(/booking confirmed/i)).toBeInTheDocument();
    const header = screen.getByRole('banner');
    expect(within(header).getByLabelText(/1 unread notifications/i)).toBeInTheDocument();

    // Toggle AM switches categories and UI labels cleanly
    await user.click(within(header).getByRole('button', { name: 'አማ' }));
    expect(await screen.findByRole('link', { name: /የቧንቧ ስራ/i })).toBeInTheDocument();

    // Strictly zero excluded escrow/wallet/payment copy
    expect(container.textContent ?? '').not.toMatch(/escrow|telebirr escrow|wallet|payout/i);
  });

  it('renders ProblemAlert with Retry when dashboard requests fail and recovers on retry', async () => {
    let attempt = 0;
    server.use(
      http.get('/api/v1/customers/me/onboarding', () => {
        attempt += 1;
        if (attempt === 1) {
          return HttpResponse.json(
            {
              title: 'Service Unavailable',
              status: 503,
              detail: 'Customer dashboard is temporarily unavailable.',
              code: 'platform.service_unavailable',
              requestId: 'req-home-503',
            },
            { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return HttpResponse.json(makeOnboarding());
      }),
      http.get('/api/v1/customers/me/profile', () =>
        HttpResponse.json<CustomerProfileResponse>({
          accountId: 'acc-cust-0001',
          email: 'sara.tadesse@example.test',
          emailVerified: true,
          fullName: 'Sara Tadesse',
          phone: null,
          phoneVerified: false,
          preferredLanguage: 'EN',
          profilePhotoUrl: null,
          serviceAreaId: 'bole',
          serviceAreaName: 'Bole',
          setupComplete: true,
          createdAt: '2026-11-01T08:00:00Z',
          updatedAt: '2026-11-01T08:00:00Z',
        }),
      ),
      http.get('/api/v1/customers/me/requests', () => HttpResponse.json(SAMPLE_REQUESTS)),
      http.get('/api/v1/customers/me/bookings', () => HttpResponse.json(SAMPLE_BOOKINGS)),
      http.get('/api/v1/categories', () => HttpResponse.json(SAMPLE_CATEGORIES)),
      http.get('/api/v1/me/notifications', () => HttpResponse.json(SAMPLE_NOTIFICATIONS)),
    );

    const { user } = renderAppAt('/customer', { authResponse: makeCustomerAuth() });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('req-home-503');
    await user.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /sara tadesse/i })).toBeInTheDocument();
    });
  });
});
