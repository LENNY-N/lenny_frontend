import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { createHttpClient } from '@/api/httpClient';
import type { AccountResponse, AuthResponse } from '@/api/types';
import { createSessionStore } from '@/features/auth/sessionStore';
import { server } from '../setup';

const sampleUser: AccountResponse = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'customer@example.test',
  phone: '+251911234567',
  status: 'ACTIVE',
  roles: ['CUSTOMER'],
  contactVerification: { emailVerified: true, phoneVerified: true },
  marketplaceVerifications: [{ role: 'CUSTOMER', status: 'APPROVED' }],
  createdAt: '2026-11-01T08:00:00Z',
  updatedAt: '2026-11-01T08:00:00Z',
};

describe('Single-flight one-time refresh token rotation', () => {
  it('coalesces 5 concurrent 401 responses into exactly one POST /api/v1/auth/refresh call and replays all requests with the rotated token', async () => {
    const store = createSessionStore();
    store.setSession({
      tokenType: 'Bearer',
      accessToken: 'expired-access-1',
      accessTokenExpiresAt: '2026-11-18T07:00:00Z',
      refreshToken: 'one-time-refresh-1',
      refreshTokenExpiresAt: '2026-12-18T07:00:00Z',
      user: sampleUser,
    });

    let activeRefreshToken = 'one-time-refresh-1';
    let refreshCallCount = 0;

    server.use(
      http.post('/api/v1/auth/refresh', async ({ request }) => {
        refreshCallCount += 1;
        const body = (await request.json()) as { refreshToken: string };
        if (body.refreshToken !== activeRefreshToken) {
          return HttpResponse.json(
            {
              title: 'Unauthorized',
              status: 401,
              detail: 'Refresh token already rotated or revoked.',
              code: 'identity.invalid_refresh_token',
              requestId: 'req-reuse-detected',
            },
            { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }

        // Rotate one-time refresh token
        activeRefreshToken = 'one-time-refresh-2';

        return HttpResponse.json<AuthResponse>({
          tokenType: 'Bearer',
          accessToken: 'fresh-access-2',
          accessTokenExpiresAt: '2026-11-18T08:00:00Z',
          refreshToken: 'one-time-refresh-2',
          refreshTokenExpiresAt: '2026-12-18T08:00:00Z',
          user: sampleUser,
        });
      }),
      http.get('/api/v1/:resource', ({ request, params }) => {
        const auth = request.headers.get('Authorization');
        if (auth !== 'Bearer fresh-access-2') {
          return HttpResponse.json(
            {
              title: 'Unauthorized',
              status: 401,
              detail: 'Access token expired.',
              code: 'security.authentication_required',
              requestId: 'req-expired-jwt',
            },
            { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return HttpResponse.json({ resource: params.resource });
      }),
    );

    const client = createHttpClient({ sessionStore: store });

    const results = await Promise.all([
      client.get<{ resource: string }>('/me'),
      client.get<{ resource: string }>('/notifications'),
      client.get<{ resource: string }>('/preferences'),
      client.get<{ resource: string }>('/onboarding'),
      client.get<{ resource: string }>('/bookings'),
    ]);

    expect(refreshCallCount).toBe(1);
    expect(results.map((r) => r.resource)).toEqual([
      'me',
      'notifications',
      'preferences',
      'onboarding',
      'bookings',
    ]);
    expect(store.getSnapshot().accessToken).toBe('fresh-access-2');
    expect(store.getSnapshot().refreshToken).toBe('one-time-refresh-2');
  });

  it('uses the newly rotated refresh token on a subsequent expiry wave', async () => {
    const store = createSessionStore();
    store.setSession({
      tokenType: 'Bearer',
      accessToken: 'expired-access-1',
      accessTokenExpiresAt: '2026-11-18T07:00:00Z',
      refreshToken: 'refresh-v1',
      refreshTokenExpiresAt: '2026-12-18T07:00:00Z',
      user: sampleUser,
    });

    let currentAccess = 'access-v1';
    let currentRefresh = 'refresh-v1';

    server.use(
      http.post('/api/v1/auth/refresh', async ({ request }) => {
        const body = (await request.json()) as { refreshToken: string };
        expect(body.refreshToken).toBe(currentRefresh);
        currentRefresh = currentRefresh === 'refresh-v1' ? 'refresh-v2' : 'refresh-v3';
        currentAccess = currentRefresh === 'refresh-v2' ? 'access-v2' : 'access-v3';
        return HttpResponse.json<AuthResponse>({
          tokenType: 'Bearer',
          accessToken: currentAccess,
          accessTokenExpiresAt: '2026-11-18T09:00:00Z',
          refreshToken: currentRefresh,
          refreshTokenExpiresAt: '2026-12-18T09:00:00Z',
          user: sampleUser,
        });
      }),
      http.get('/api/v1/me', ({ request }) => {
        if (request.headers.get('Authorization') !== `Bearer ${currentAccess}`) {
          return HttpResponse.json(
            { title: 'Unauthorized', status: 401, code: 'security.authentication_required' },
            { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return HttpResponse.json({ ok: currentAccess });
      }),
    );

    const client = createHttpClient({ sessionStore: store });
    const first = await client.get<{ ok: string }>('/me');
    expect(first.ok).toBe('access-v2');

    // Simulate server advancing required token again
    currentAccess = 'access-v3';
    const second = await client.get<{ ok: string }>('/me');
    expect(second.ok).toBe('access-v3');
    expect(store.getSnapshot().refreshToken).toBe('refresh-v3');
  });

  it('clears session state and fires onSessionExpired once when refresh returns identity.invalid_refresh_token or identity.account_inactive', async () => {
    const store = createSessionStore();
    store.setSession({
      tokenType: 'Bearer',
      accessToken: 'expired-access-1',
      accessTokenExpiresAt: '2026-11-18T07:00:00Z',
      refreshToken: 'revoked-refresh-1',
      refreshTokenExpiresAt: '2026-12-18T07:00:00Z',
      user: sampleUser,
    });

    const onSessionExpired = vi.fn();

    server.use(
      http.get('/api/v1/me', () =>
        HttpResponse.json(
          { title: 'Unauthorized', status: 401, code: 'security.authentication_required' },
          { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.get('/api/v1/notifications', () =>
        HttpResponse.json(
          { title: 'Unauthorized', status: 401, code: 'security.authentication_required' },
          { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.post('/api/v1/auth/refresh', () =>
        HttpResponse.json(
          {
            title: 'Unauthorized',
            status: 401,
            detail: 'Account has been suspended.',
            code: 'identity.account_inactive',
            requestId: 'req-suspended-1',
          },
          { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    const client = createHttpClient({ sessionStore: store, onSessionExpired });

    const settled = await Promise.allSettled([
      client.get('/me'),
      client.get('/notifications'),
    ]);

    expect(settled[0]?.status).toBe('rejected');
    expect(settled[1]?.status).toBe('rejected');
    expect(store.getSnapshot().isAuthenticated).toBe(false);
    expect(store.getSnapshot().accessToken).toBeNull();
    expect(store.getSnapshot().refreshToken).toBeNull();
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
    expect(onSessionExpired).toHaveBeenCalledWith('identity.account_inactive');
  });

  it('clears session immediately without attempting refresh when a protected call directly returns identity.account_inactive', async () => {
    const store = createSessionStore();
    store.setSession({
      tokenType: 'Bearer',
      accessToken: 'active-jwt-before-suspend',
      accessTokenExpiresAt: '2026-11-18T09:00:00Z',
      refreshToken: 'refresh-1',
      refreshTokenExpiresAt: '2026-12-18T09:00:00Z',
      user: sampleUser,
    });

    const onSessionExpired = vi.fn();
    let refreshAttempted = false;

    server.use(
      http.get('/api/v1/me', () =>
        HttpResponse.json(
          {
            title: 'Unauthorized',
            status: 401,
            detail: 'Account status is SUSPENDED.',
            code: 'identity.account_inactive',
          },
          { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.post('/api/v1/auth/refresh', () => {
        refreshAttempted = true;
        return HttpResponse.json({}, { status: 401 });
      }),
    );

    const client = createHttpClient({ sessionStore: store, onSessionExpired });

    await expect(client.get('/me')).rejects.toMatchObject({
      status: 401,
      code: 'identity.account_inactive',
    });

    expect(refreshAttempted).toBe(false);
    expect(store.getSnapshot().isAuthenticated).toBe(false);
    expect(onSessionExpired).toHaveBeenCalledWith('identity.account_inactive');
  });
});
