import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { createHttpClient } from '@/api/httpClient';
import type {
  AccountResponse,
  AuthResponse,
  CustomerOnboardingStatusResponse,
  ExternalIdentityResponse,
  ProviderOnboardingStatusResponse,
} from '@/api/types';
import { createAuthService } from '@/features/auth/authService';
import { createSessionStore } from '@/features/auth/sessionStore';
import { server } from '../../setup';

function buildAccount(overrides: Partial<AccountResponse> = {}): AccountResponse {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    email: 'user@example.test',
    phone: null,
    status: 'ACTIVE',
    roles: ['CUSTOMER'],
    contactVerification: { emailVerified: false, phoneVerified: false },
    marketplaceVerifications: [{ role: 'CUSTOMER', status: 'PENDING' }],
    createdAt: '2026-11-10T09:00:00Z',
    updatedAt: '2026-11-10T09:00:00Z',
    ...overrides,
  };
}

describe('authService & sessionStore', () => {
  it('registers customer with strictly { email, password } (no role field) and validates 12-128 char password', async () => {
    const store = createSessionStore();
    const httpClient = createHttpClient({ sessionStore: store });
    const auth = createAuthService({ httpClient, sessionStore: store });

    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.post('/api/v1/auth/register/customers', async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json<AuthResponse>(
          {
            tokenType: 'Bearer',
            accessToken: 'cust-access-1',
            accessTokenExpiresAt: '2026-11-18T09:00:00Z',
            refreshToken: 'cust-refresh-1',
            refreshTokenExpiresAt: '2026-12-18T09:00:00Z',
            user: buildAccount({ email: 'sara@example.test', roles: ['CUSTOMER'] }),
          },
          { status: 201 },
        );
      }),
    );

    await expect(
      auth.registerCustomer({ email: 'sara@example.test', password: 'short' }),
    ).rejects.toThrow(/12/);

    const result = await auth.registerCustomer({
      email: 'sara@example.test',
      password: 'strong-passphrase-2026',
    });

    expect(capturedBody).toEqual({
      email: 'sara@example.test',
      password: 'strong-passphrase-2026',
    });
    expect(capturedBody).not.toHaveProperty('role');
    expect(capturedBody).not.toHaveProperty('roles');
    expect(result.user.roles).toEqual(['CUSTOMER']);
    expect(store.getSnapshot().isAuthenticated).toBe(true);
    expect(store.getSnapshot().accessToken).toBe('cust-access-1');
  });

  it('registers service provider with optional E.164 phone and omits role field', async () => {
    const store = createSessionStore();
    const httpClient = createHttpClient({ sessionStore: store });
    const auth = createAuthService({ httpClient, sessionStore: store });

    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.post('/api/v1/auth/register/service-providers', async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json<AuthResponse>(
          {
            tokenType: 'Bearer',
            accessToken: 'prov-access-1',
            accessTokenExpiresAt: '2026-11-18T09:00:00Z',
            refreshToken: 'prov-refresh-1',
            refreshTokenExpiresAt: '2026-12-18T09:00:00Z',
            user: buildAccount({
              email: 'abebe@example.test',
              phone: '+251911234567',
              roles: ['SERVICE_PROVIDER'],
            }),
          },
          { status: 201 },
        );
      }),
    );

    await expect(
      auth.registerServiceProvider({
        email: 'abebe@example.test',
        password: 'strong-passphrase-2026',
        phone: '0911234567',
      }),
    ).rejects.toThrow(/E\.164/);

    const result = await auth.registerServiceProvider({
      email: 'abebe@example.test',
      password: 'strong-passphrase-2026',
      phone: '+251911234567',
    });

    expect(capturedBody).toEqual({
      email: 'abebe@example.test',
      password: 'strong-passphrase-2026',
      phone: '+251911234567',
    });
    expect(capturedBody).not.toHaveProperty('role');
    expect(result.user.roles).toEqual(['SERVICE_PROVIDER']);
  });

  it('exchanges Google ID token at /auth/google without sending it in Authorization Bearer', async () => {
    const store = createSessionStore();
    const httpClient = createHttpClient({ sessionStore: store });
    const auth = createAuthService({ httpClient, sessionStore: store });

    let seenAuthHeader: string | null = 'UNSET';
    let seenBody: unknown = null;

    server.use(
      http.post('/api/v1/auth/google', async ({ request }) => {
        seenAuthHeader = request.headers.get('Authorization');
        seenBody = await request.json();
        return HttpResponse.json<AuthResponse>({
          tokenType: 'Bearer',
          accessToken: 'platform-jwt-from-google',
          accessTokenExpiresAt: '2026-11-18T09:00:00Z',
          refreshToken: 'platform-refresh-from-google',
          refreshTokenExpiresAt: '2026-12-18T09:00:00Z',
          user: buildAccount({
            email: 'google-user@example.test',
            roles: ['CUSTOMER'],
            contactVerification: { emailVerified: true, phoneVerified: false },
          }),
        });
      }),
    );

    const res = await auth.authenticateWithGoogle({
      idToken: 'google-oidc-id-token-xyz',
      requestedRole: 'CUSTOMER',
    });

    expect(seenAuthHeader).toBeNull();
    expect(seenBody).toEqual({
      idToken: 'google-oidc-id-token-xyz',
      requestedRole: 'CUSTOMER',
    });
    expect(res.accessToken).toBe('platform-jwt-from-google');
    expect(store.getSnapshot().accessToken).toBe('platform-jwt-from-google');
  });

  it('handles identity.google_account_link_required by retaining pending idToken in memory, logging in natively, and linking via /me/auth-identities/google', async () => {
    const store = createSessionStore();
    const httpClient = createHttpClient({ sessionStore: store });
    const auth = createAuthService({ httpClient, sessionStore: store });

    let linkAuthHeader: string | null = null;

    server.use(
      http.post('/api/v1/auth/google', () =>
        HttpResponse.json(
          {
            title: 'Conflict',
            status: 409,
            detail: 'Existing native account must log in and link Google explicitly.',
            code: 'identity.google_account_link_required',
            requestId: 'req-link-req',
          },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.post('/api/v1/auth/login', () =>
        HttpResponse.json<AuthResponse>({
          tokenType: 'Bearer',
          accessToken: 'native-jwt-for-link',
          accessTokenExpiresAt: '2026-11-18T09:00:00Z',
          refreshToken: 'native-refresh-for-link',
          refreshTokenExpiresAt: '2026-12-18T09:00:00Z',
          user: buildAccount({ email: 'native@example.test', roles: ['CUSTOMER'] }),
        }),
      ),
      http.post('/api/v1/me/auth-identities/google', async ({ request }) => {
        linkAuthHeader = request.headers.get('Authorization');
        const body = (await request.json()) as { idToken: string };
        expect(body.idToken).toBe('pending-google-token-secret');
        return HttpResponse.json<ExternalIdentityResponse>({
          provider: 'GOOGLE',
          verifiedEmail: 'native@example.test',
          linkedAt: '2026-11-18T07:30:00Z',
        });
      }),
    );

    await expect(
      auth.authenticateWithGoogle({
        idToken: 'pending-google-token-secret',
        requestedRole: 'CUSTOMER',
      }),
    ).rejects.toMatchObject({
      code: 'identity.google_account_link_required',
    });

    // Pending Google token lives strictly in memory, never in web storage
    expect(store.getPendingGoogleIdToken()).toBe('pending-google-token-secret');
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    await auth.login({ email: 'native@example.test', password: 'strong-passphrase-2026' });
    const linked = await auth.linkGoogleIdentity();

    expect(linkAuthHeader).toBe('Bearer native-jwt-for-link');
    expect(linked.verifiedEmail).toBe('native@example.test');
    expect(store.getPendingGoogleIdToken()).toBeNull();
  });

  it('fetches explicit onboarding readiness and preserves setupComplete !== marketplaceEligible', async () => {
    const store = createSessionStore();
    store.setSession({
      tokenType: 'Bearer',
      accessToken: 'prov-jwt-1',
      accessTokenExpiresAt: '2026-11-18T09:00:00Z',
      refreshToken: 'prov-refresh-1',
      refreshTokenExpiresAt: '2026-12-18T09:00:00Z',
      user: buildAccount({ roles: ['SERVICE_PROVIDER'] }),
    });

    const httpClient = createHttpClient({ sessionStore: store });
    const auth = createAuthService({ httpClient, sessionStore: store });

    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json<ProviderOnboardingStatusResponse>({
          accountStatus: 'ACTIVE',
          role: 'SERVICE_PROVIDER',
          setupStatus: 'COMPLETE',
          setupComplete: true,
          verificationStatus: 'PENDING',
          verificationSubmittedAt: '2026-11-18T06:00:00Z',
          marketplaceEligible: false,
          contactVerification: { emailVerified: true, phoneVerified: false },
          requirements: {
            fullNameProvided: true,
            professionalProfileProvided: true,
            requiredContactVerified: true,
          },
        }),
      ),
      http.get('/api/v1/customers/me/onboarding', () =>
        HttpResponse.json<CustomerOnboardingStatusResponse>({
          accountStatus: 'ACTIVE',
          role: 'CUSTOMER',
          setupStatus: 'IN_PROGRESS',
          setupComplete: false,
          verificationStatus: 'PENDING',
          verificationSubmittedAt: null,
          marketplaceEligible: false,
          contactVerification: { emailVerified: true, phoneVerified: false },
          requirements: {
            fullNameProvided: true,
            preferredLanguageSelected: true,
            requiredContactVerified: true,
            serviceAreaSelected: false,
          },
        }),
      ),
    );

    const providerStatus = await auth.getProviderOnboarding();
    expect(providerStatus.setupComplete).toBe(true);
    expect(providerStatus.verificationStatus).toBe('PENDING');
    expect(providerStatus.marketplaceEligible).toBe(false);

    const customerStatus = await auth.getCustomerOnboarding();
    expect(customerStatus.setupStatus).toBe('IN_PROGRESS');
    expect(customerStatus.requirements.serviceAreaSelected).toBe(false);
  });

  it('calls POST /api/v1/auth/logout with Bearer JWT and always clears session state locally', async () => {
    const store = createSessionStore();
    store.setSession({
      tokenType: 'Bearer',
      accessToken: 'jwt-to-revoke',
      accessTokenExpiresAt: '2026-11-18T09:00:00Z',
      refreshToken: 'refresh-to-revoke',
      refreshTokenExpiresAt: '2026-12-18T09:00:00Z',
      user: buildAccount(),
    });

    let logoutAuthHeader: string | null = null;
    server.use(
      http.post('/api/v1/auth/logout', ({ request }) => {
        logoutAuthHeader = request.headers.get('Authorization');
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const httpClient = createHttpClient({ sessionStore: store });
    const auth = createAuthService({ httpClient, sessionStore: store });

    await auth.logout();

    expect(logoutAuthHeader).toBe('Bearer jwt-to-revoke');
    expect(store.getSnapshot().isAuthenticated).toBe(false);
    expect(store.getSnapshot().accessToken).toBeNull();
    expect(store.getSnapshot().refreshToken).toBeNull();
  });
});
