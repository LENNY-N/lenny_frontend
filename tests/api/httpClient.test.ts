import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { createHttpClient } from '@/api/httpClient';
import { ApiError } from '@/api/problemDetail';
import type { CategoryResponse, DistrictResponse, PageResponse, PublicProviderResponse } from '@/api/types';
import { createSessionStore } from '@/features/auth/sessionStore';
import { server } from '../setup';

describe('createHttpClient', () => {
  it('targets /api/v1, attaches a unique UUID X-Correlation-ID, and injects Bearer token for protected endpoints', async () => {
    const store = createSessionStore();
    store.setSession({
      tokenType: 'Bearer',
      accessToken: 'jwt-access-1',
      accessTokenExpiresAt: '2026-12-01T12:00:00Z',
      refreshToken: 'refresh-1',
      refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
      user: {
        id: '00000000-0000-0000-0000-000000000001',
        email: 'customer@example.test',
        phone: null,
        status: 'ACTIVE',
        roles: ['CUSTOMER'],
        contactVerification: { emailVerified: true, phoneVerified: false },
        marketplaceVerifications: [{ role: 'CUSTOMER', status: 'PENDING' }],
        createdAt: '2026-11-01T10:00:00Z',
        updatedAt: '2026-11-01T10:00:00Z',
      },
    });

    const seenHeaders: Array<{ url: string; correlationId: string | null; auth: string | null }> = [];

    server.use(
      http.get('/api/v1/districts', ({ request }) => {
        seenHeaders.push({
          url: request.url,
          correlationId: request.headers.get('X-Correlation-ID'),
          auth: request.headers.get('Authorization'),
        });
        return HttpResponse.json<DistrictResponse[]>([
          { id: 'bole', name: 'Bole', city: 'Addis Ababa' },
        ]);
      }),
      http.get('/api/v1/me', ({ request }) => {
        seenHeaders.push({
          url: request.url,
          correlationId: request.headers.get('X-Correlation-ID'),
          auth: request.headers.get('Authorization'),
        });
        return HttpResponse.json(store.getSnapshot().user);
      }),
    );

    const client = createHttpClient({ sessionStore: store });

    const districts = await client.get<DistrictResponse[]>('/districts', { auth: 'none' });
    const me = await client.get('/me');

    expect(districts).toEqual([{ id: 'bole', name: 'Bole', city: 'Addis Ababa' }]);
    expect(me).toEqual(store.getSnapshot().user);
    expect(seenHeaders).toHaveLength(2);
    expect(seenHeaders[0]?.auth).toBeNull();
    expect(seenHeaders[1]?.auth).toBe('Bearer jwt-access-1');
    expect(seenHeaders[0]?.correlationId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(seenHeaders[1]?.correlationId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(seenHeaders[0]?.correlationId).not.toBe(seenHeaders[1]?.correlationId);
  });

  it('deserializes OpenAPI PageResponse envelopes using items, page, size, totalItems, totalPages, hasNext', async () => {
    const store = createSessionStore();
    const client = createHttpClient({ sessionStore: store });

    server.use(
      http.get('/api/v1/providers', () =>
        HttpResponse.json<PageResponse<PublicProviderResponse>>({
          items: [
            {
              providerId: '11111111-1111-1111-1111-111111111111',
              available: true,
              availability: [],
              averageRating: null,
              ratingCount: 0,
              categories: [] as CategoryResponse[],
              experienceYears: 5,
              portfolioSummary: null,
              pricingSummary: 'ETB 400 inspection fee',
              professionalDescription: 'Experienced residential plumber in Bole.',
              profilePhotoAvailable: false,
              profilePhotoUrl: null,
              profileUpdatedAt: '2026-11-10T10:00:00Z',
              serviceArea: 'Bole',
              skills: ['Pipe repair'],
              verificationApproved: true,
            },
          ],
          page: 0,
          size: 20,
          totalItems: 1,
          totalPages: 1,
          hasNext: false,
        }),
      ),
    );

    const page = await client.get<PageResponse<PublicProviderResponse>>('/providers', {
      auth: 'none',
      query: { serviceArea: 'Bole', page: 0, size: 20 },
    });

    expect(page.items).toHaveLength(1);
    expect(page.totalItems).toBe(1);
    expect(page.hasNext).toBe(false);
    expect(page.items[0]?.averageRating).toBeNull();
    expect(page.items[0]?.ratingCount).toBe(0);
  });

  it('handles 204 No Content responses without attempting JSON parsing', async () => {
    const store = createSessionStore();
    store.setSession({
      tokenType: 'Bearer',
      accessToken: 'jwt-access-1',
      accessTokenExpiresAt: '2026-12-01T12:00:00Z',
      refreshToken: 'refresh-1',
      refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
      user: {
        id: '00000000-0000-0000-0000-000000000001',
        email: 'customer@example.test',
        phone: null,
        status: 'ACTIVE',
        roles: ['CUSTOMER'],
        contactVerification: { emailVerified: true, phoneVerified: false },
        marketplaceVerifications: [],
        createdAt: '2026-11-01T10:00:00Z',
        updatedAt: '2026-11-01T10:00:00Z',
      },
    });

    server.use(
      http.delete('/api/v1/me/profile-photo', () => new HttpResponse(null, { status: 204 })),
    );

    const client = createHttpClient({ sessionStore: store });
    const result = await client.delete<void>('/me/profile-photo');
    expect(result).toBeUndefined();
  });

  it('sends FormData multipart bodies without manually overriding the Content-Type boundary', async () => {
    const store = createSessionStore();
    store.setSession({
      tokenType: 'Bearer',
      accessToken: 'jwt-access-1',
      accessTokenExpiresAt: '2026-12-01T12:00:00Z',
      refreshToken: 'refresh-1',
      refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
      user: {
        id: '00000000-0000-0000-0000-000000000001',
        email: 'customer@example.test',
        phone: null,
        status: 'ACTIVE',
        roles: ['CUSTOMER'],
        contactVerification: { emailVerified: true, phoneVerified: false },
        marketplaceVerifications: [],
        createdAt: '2026-11-01T10:00:00Z',
        updatedAt: '2026-11-01T10:00:00Z',
      },
    });

    let capturedContentType = '';
    server.use(
      http.put('/api/v1/me/profile-photo', async ({ request }) => {
        capturedContentType = request.headers.get('Content-Type') ?? '';
        const formData = await request.formData();
        const file = formData.get('file');
        expect(file).toBeTruthy();
        return HttpResponse.json({
          profilePhotoUrl: '/api/v1/me/profile-photo?v=8e22f4b8-5c50-4f42-9fdf-9db675e152ef',
        });
      }),
    );

    const client = createHttpClient({ sessionStore: store });
    const form = new FormData();
    form.append('file', new File(['img-bytes'], 'avatar.png', { type: 'image/png' }));

    const response = await client.put<{ profilePhotoUrl: string }>('/me/profile-photo', form);
    expect(response.profilePhotoUrl).toContain('/api/v1/me/profile-photo?v=');
    expect(capturedContentType).toContain('multipart/form-data; boundary=');
  });

  it('throws ApiError parsed from ProblemDetail on 4xx/5xx responses', async () => {
    const store = createSessionStore();
    const client = createHttpClient({ sessionStore: store });

    server.use(
      http.post('/api/v1/auth/login', () =>
        HttpResponse.json(
          {
            title: 'Unauthorized',
            status: 401,
            detail: 'Invalid email or password.',
            code: 'identity.invalid_credentials',
            requestId: 'req-login-fail',
          },
          { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    await expect(
      client.post('/auth/login', { email: 'bad@example.test', password: 'wrongpassword' }, { auth: 'none' }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      code: 'identity.invalid_credentials',
      requestId: 'req-login-fail',
    } satisfies Partial<ApiError>);
  });
});
