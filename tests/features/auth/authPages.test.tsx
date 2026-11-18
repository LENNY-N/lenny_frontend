import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { AccountResponse, AuthResponse, ExternalIdentityResponse } from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

function buildAccount(overrides: Partial<AccountResponse> = {}): AccountResponse {
  return {
    id: 'acc-0000-0000-0000-000000000001',
    email: 'customer@example.test',
    phone: null,
    status: 'ACTIVE',
    roles: ['CUSTOMER'],
    contactVerification: { emailVerified: false, phoneVerified: false },
    marketplaceVerifications: [{ role: 'CUSTOMER', status: 'PENDING' }],
    createdAt: '2026-11-18T07:00:00Z',
    updatedAt: '2026-11-18T07:00:00Z',
    ...overrides,
  };
}

function registerCustomerHomeHandlers() {
  server.use(
    http.get('/api/v1/customers/me/onboarding', () =>
      HttpResponse.json({
        accountStatus: 'ACTIVE',
        role: 'CUSTOMER',
        setupStatus: 'NOT_STARTED',
        setupComplete: false,
        verificationStatus: 'PENDING',
        verificationSubmittedAt: null,
        marketplaceEligible: false,
        contactVerification: { emailVerified: false, phoneVerified: false },
        requirements: {
          fullNameProvided: false,
          preferredLanguageSelected: false,
          requiredContactVerified: false,
          serviceAreaSelected: false,
        },
      }),
    ),
    http.get('/api/v1/customers/me/profile', () =>
      HttpResponse.json({ title: 'Not Found', status: 404 }, { status: 404 }),
    ),
    http.get('/api/v1/customers/me/requests', () =>
      HttpResponse.json({
        items: [],
        page: 0,
        size: 6,
        totalItems: 0,
        totalPages: 0,
        hasNext: false,
      }),
    ),
    http.get('/api/v1/customers/me/bookings', () =>
      HttpResponse.json({
        items: [],
        page: 0,
        size: 6,
        totalItems: 0,
        totalPages: 0,
        hasNext: false,
      }),
    ),
    http.get('/api/v1/categories', () => HttpResponse.json([])),
    http.get('/api/v1/me/notifications', () =>
      HttpResponse.json({
        items: [],
        page: 0,
        size: 5,
        totalItems: 0,
        totalPages: 0,
        hasNext: false,
      }),
    ),
  );
}

describe('Authentication Pages (/auth/login, /auth/signup, /auth/link-google)', () => {
  it('renders Email Address input (matching OpenAPI LoginRequest) and omits fake Forgot Password mutation', () => {
    renderAppAt('/auth/login');

    const emailInput = screen.getByLabelText(/email address/i);
    expect(emailInput).toHaveAttribute('type', 'email');
    expect(screen.queryByText(/forgot password/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /need help|account support/i })).toHaveAttribute('href', '/support');
  });

  it('validates 12-128 char password and E.164 phone client-side before sending any signup request', async () => {
    let networkCalls = 0;
    server.use(
      http.post('/api/v1/auth/register/*', () => {
        networkCalls += 1;
        return HttpResponse.json({}, { status: 201 });
      }),
    );

    const { user } = renderAppAt('/auth/signup');

    // Select Service Provider role to reveal optional phone field
    await user.click(screen.getByRole('radio', { name: /service provider/i }));
    await user.type(screen.getByLabelText(/email address/i), 'abebe@example.test');
    await user.type(screen.getByLabelText(/^password$/i), 'short-pw');
    await user.type(screen.getByLabelText(/phone number/i), '0911234567');
    await user.click(screen.getByRole('button', { name: /create provider account|sign up/i }));

    expect(await screen.findByText(/12 and 128 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/e\.164/i)).toBeInTheDocument();
    expect(networkCalls).toBe(0);
  });

  it('registers Customer with strictly { email, password } (no role field) and redirects to /customer', async () => {
    let capturedBody: Record<string, unknown> | null = null;
    registerCustomerHomeHandlers();
    server.use(
      http.post('/api/v1/auth/register/customers', async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json<AuthResponse>(
          {
            tokenType: 'Bearer',
            accessToken: 'jwt-customer-new',
            accessTokenExpiresAt: '2026-11-18T12:00:00Z',
            refreshToken: 'ref-customer-new',
            refreshTokenExpiresAt: '2026-12-18T12:00:00Z',
            user: buildAccount({ email: 'sara@example.test', roles: ['CUSTOMER'] }),
          },
          { status: 201 },
        );
      }),
    );

    const { user } = renderAppAt('/auth/signup');

    await user.type(screen.getByLabelText(/email address/i), 'sara@example.test');
    await user.type(screen.getByLabelText(/^password$/i), 'valid-passphrase-2026');
    await user.click(screen.getByRole('button', { name: /create customer account/i }));

    await waitFor(() => {
      expect(window.location.pathname).toBe('/customer');
    });

    expect(capturedBody).toEqual({
      email: 'sara@example.test',
      password: 'valid-passphrase-2026',
    });
    expect(capturedBody).not.toHaveProperty('role');
  });

  it('switches to Service Provider signup, sends optional E.164 phone without role, and redirects to /provider/onboarding/profile', async () => {
    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.get('/api/v1/districts', () => HttpResponse.json([])),
      http.get('/api/v1/categories', () => HttpResponse.json([])),
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json({
          accountStatus: 'ACTIVE',
          role: 'SERVICE_PROVIDER',
          setupStatus: 'NOT_STARTED',
          setupComplete: false,
          verificationStatus: 'PENDING',
          verificationSubmittedAt: null,
          marketplaceEligible: false,
          contactVerification: { emailVerified: false, phoneVerified: false },
          requirements: {
            fullNameProvided: false,
            professionalProfileProvided: false,
            requiredContactVerified: false,
          },
        }),
      ),
      http.get('/api/v1/providers/me/profile', () =>
        HttpResponse.json({ title: 'Not Found', status: 404 }, { status: 404 }),
      ),
      http.get('/api/v1/providers/me/categories', () => HttpResponse.json([])),
      http.post('/api/v1/auth/register/service-providers', async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json<AuthResponse>(
          {
            tokenType: 'Bearer',
            accessToken: 'jwt-provider-new',
            accessTokenExpiresAt: '2026-11-18T12:00:00Z',
            refreshToken: 'ref-provider-new',
            refreshTokenExpiresAt: '2026-12-18T12:00:00Z',
            user: buildAccount({
              email: 'dawit@example.test',
              phone: '+251911234567',
              roles: ['SERVICE_PROVIDER'],
            }),
          },
          { status: 201 },
        );
      }),
    );

    const { user } = renderAppAt('/auth/signup?role=SERVICE_PROVIDER');

    await user.type(screen.getByLabelText(/email address/i), 'dawit@example.test');
    await user.type(screen.getByLabelText(/^password$/i), 'valid-passphrase-2026');
    await user.type(screen.getByLabelText(/phone number/i), '+251911234567');
    await user.click(screen.getByRole('button', { name: /create provider account/i }));

    await waitFor(() => {
      expect(window.location.pathname).toBe('/provider/onboarding/profile');
    });

    expect(capturedBody).toEqual({
      email: 'dawit@example.test',
      password: 'valid-passphrase-2026',
      phone: '+251911234567',
    });
    expect(capturedBody).not.toHaveProperty('role');
  });

  it('handles identity.google_account_link_required by keeping idToken in memory only, logging in natively, and linking via /me/auth-identities/google', async () => {
    let googleAuthHeader: string | null = 'UNSET';
    let linkAuthHeader: string | null = null;
    let linkedBody: unknown = null;

    registerCustomerHomeHandlers();
    server.use(
      http.post('/api/v1/auth/google', ({ request }) => {
        googleAuthHeader = request.headers.get('Authorization');
        return HttpResponse.json(
          {
            title: 'Conflict',
            status: 409,
            detail: 'A native account already exists for this email. Log in to link Google.',
            code: 'identity.google_account_link_required',
            requestId: 'req-google-409',
          },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
      http.post('/api/v1/auth/login', () =>
        HttpResponse.json<AuthResponse>({
          tokenType: 'Bearer',
          accessToken: 'native-jwt-999',
          accessTokenExpiresAt: '2026-11-18T12:00:00Z',
          refreshToken: 'native-ref-999',
          refreshTokenExpiresAt: '2026-12-18T12:00:00Z',
          user: buildAccount({ email: 'native@example.test', roles: ['CUSTOMER'] }),
        }),
      ),
      http.post('/api/v1/me/auth-identities/google', async ({ request }) => {
        linkAuthHeader = request.headers.get('Authorization');
        linkedBody = await request.json();
        return HttpResponse.json<ExternalIdentityResponse>({
          provider: 'GOOGLE',
          verifiedEmail: 'native@example.test',
          linkedAt: '2026-11-18T08:00:00Z',
        });
      }),
    );

    (
      window as Window & { __LENNY_GOOGLE_ID_TOKEN_PROVIDER__?: () => Promise<string> }
    ).__LENNY_GOOGLE_ID_TOKEN_PROVIDER__ = async () => 'oidc-google-id-token-secret';

    const { user } = renderAppAt('/auth/login');
    await user.click(screen.getByRole('button', { name: /continue with google/i }));

    await waitFor(() => {
      expect(window.location.pathname).toBe('/auth/link-google');
    });

    expect(googleAuthHeader).toBeNull();
    // Google token must never be persisted to browser storage
    expect(window.localStorage.getItem('lenny.web.auth.session')).toBeNull();
    expect(JSON.stringify(window.sessionStorage)).not.toContain('oidc-google-id-token-secret');

    await user.type(screen.getByLabelText(/email address/i), 'native@example.test');
    await user.type(screen.getByLabelText(/^password$/i), 'native-password-2026');
    await user.click(screen.getByRole('button', { name: /log in & link google/i }));

    await waitFor(() => {
      expect(window.location.pathname).toBe('/customer');
    });

    expect(linkAuthHeader).toBe('Bearer native-jwt-999');
    expect(linkedBody).toEqual({ idToken: 'oidc-google-id-token-secret' });

    delete (window as Window & { __LENNY_GOOGLE_ID_TOKEN_PROVIDER__?: () => Promise<string> })
      .__LENNY_GOOGLE_ID_TOKEN_PROVIDER__;
  });

  it('surfaces ProblemAlert with code and requestId for invalid_credentials, account_inactive, validation_failed, contact_already_registered, and google_auth_unavailable', async () => {
    const scenarios = [
      {
        path: '/auth/login',
        endpoint: '/api/v1/auth/login',
        status: 401,
        code: 'identity.invalid_credentials',
        requestId: 'req-bad-creds',
        detail: 'Invalid email or password.',
      },
      {
        path: '/auth/login',
        endpoint: '/api/v1/auth/login',
        status: 401,
        code: 'identity.account_inactive',
        requestId: 'req-inactive',
        detail: 'This account has been suspended.',
      },
      {
        path: '/auth/signup',
        endpoint: '/api/v1/auth/register/customers',
        status: 409,
        code: 'identity.contact_already_registered',
        requestId: 'req-dup-email',
        detail: 'Email is already registered.',
      },
      {
        path: '/auth/signup',
        endpoint: '/api/v1/auth/register/customers',
        status: 400,
        code: 'request.validation_failed',
        requestId: 'req-val-400',
        detail: 'Password failed server validation.',
      },
    ];

    for (const sc of scenarios) {
      server.use(
        http.post(sc.endpoint, () =>
          HttpResponse.json(
            {
              title: 'Authentication Error',
              status: sc.status,
              detail: sc.detail,
              code: sc.code,
              requestId: sc.requestId,
            },
            { status: sc.status, headers: { 'Content-Type': 'application/problem+json' } },
          ),
        ),
      );

      const { user, unmount } = renderAppAt(sc.path);
      await user.type(screen.getByLabelText(/email address/i), 'test@example.test');
      await user.type(screen.getByLabelText(/^password$/i), 'valid-passphrase-2026');
      await user.click(
        screen.getByRole('button', {
          name: sc.path === '/auth/login' ? /log in to lenny/i : /create customer account/i,
        }),
      );

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(sc.code);
      expect(alert).toHaveTextContent(sc.requestId);
      expect(alert).toHaveTextContent(sc.detail);
      unmount();
    }

    // Google auth unavailable
    server.use(
      http.post('/api/v1/auth/google', () =>
        HttpResponse.json(
          {
            title: 'Service Unavailable',
            status: 503,
            detail: 'Google sign-in is not configured in this environment.',
            code: 'identity.google_auth_unavailable',
            requestId: 'req-google-503',
          },
          { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    (
      window as Window & { __LENNY_GOOGLE_ID_TOKEN_PROVIDER__?: () => Promise<string> }
    ).__LENNY_GOOGLE_ID_TOKEN_PROVIDER__ = async () => 'oidc-google-id-token-xyz';

    const { user } = renderAppAt('/auth/login');
    await user.click(screen.getByRole('button', { name: /continue with google/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('identity.google_auth_unavailable');
    expect(alert).toHaveTextContent('req-google-503');

    delete (window as Window & { __LENNY_GOOGLE_ID_TOKEN_PROVIDER__?: () => Promise<string> })
      .__LENNY_GOOGLE_ID_TOKEN_PROVIDER__;
  });

  it('redirects already authenticated visitors from /auth/login to their role workspace', async () => {
    server.use(
      http.get('/api/v1/admin/dashboard', () =>
        HttpResponse.json({
          totalCustomers: 0,
          totalProviders: 0,
          activeCategories: 0,
          averageProviderRating: null,
          completedServices: 0,
          cancellationCount: 0,
          openReports: 0,
          openSupportCases: 0,
          verificationCounts: {},
          requestCounts: {},
          bookingCounts: {},
          postingFeeCounts: {},
          recentActivity: [],
        }),
      ),
      http.get('/api/v1/admin/audit-events', () =>
        HttpResponse.json({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
    );

    renderAppAt('/auth/login', {
      authResponse: {
        tokenType: 'Bearer',
        accessToken: 'jwt-admin-active',
        accessTokenExpiresAt: '2026-12-01T00:00:00Z',
        refreshToken: 'ref-admin-active',
        refreshTokenExpiresAt: '2026-12-30T00:00:00Z',
        user: buildAccount({ email: 'admin@lenny.et', roles: ['ADMIN'] }),
      },
    });

    await waitFor(() => {
      expect(window.location.pathname).toBe('/admin');
    });
  });
});
