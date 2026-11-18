import { describe, expect, it } from 'vitest';
import { ApiError, hasProblemCode, parseProblemDetail } from '@/api/problemDetail';

describe('parseProblemDetail & ApiError', () => {
  it('parses RFC 9457 application/problem+json payloads with status, title, detail, code, and requestId', async () => {
    const response = new Response(
      JSON.stringify({
        type: 'https://api.lenny.test/errors/invalid-credentials',
        title: 'Unauthorized',
        status: 401,
        detail: 'Email or password is invalid.',
        instance: '/api/v1/auth/login',
        code: 'identity.invalid_credentials',
        requestId: 'req-abc-123',
      }),
      {
        status: 401,
        headers: {
          'Content-Type': 'application/problem+json',
        },
      },
    );

    const error = await parseProblemDetail(response, 'corr-fallback-1');

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(401);
    expect(error.title).toBe('Unauthorized');
    expect(error.detail).toBe('Email or password is invalid.');
    expect(error.code).toBe('identity.invalid_credentials');
    expect(error.requestId).toBe('req-abc-123');
    expect(error.instance).toBe('/api/v1/auth/login');
    expect(hasProblemCode(error, 'identity.invalid_credentials')).toBe(true);
    expect(hasProblemCode(error, 'identity.account_inactive')).toBe(false);
  });

  it('falls back to X-Request-ID / correlationId when problem+json omits requestId', async () => {
    const response = new Response(
      JSON.stringify({
        title: 'Conflict',
        status: 409,
        detail: 'Booking schedule overlaps an existing confirmed slot.',
        code: 'BOOKING_SCHEDULE_CONFLICT',
      }),
      {
        status: 409,
        headers: {
          'Content-Type': 'application/problem+json',
          'X-Request-ID': 'header-req-99',
        },
      },
    );

    const error = await parseProblemDetail(response, 'corr-99');

    expect(error.status).toBe(409);
    expect(error.code).toBe('BOOKING_SCHEDULE_CONFLICT');
    expect(error.requestId).toBe('header-req-99');
  });

  it('handles non-JSON 503 gateway/unavailable responses cleanly', async () => {
    const response = new Response('Service Unavailable', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: {
        'Content-Type': 'text/plain',
      },
    });

    const error = await parseProblemDetail(response, 'corr-503');

    expect(error.status).toBe(503);
    expect(error.title).toBe('Service Unavailable');
    expect(error.detail).toBe('Service Unavailable');
    expect(error.requestId).toBe('corr-503');
    expect(error.code).toBeUndefined();
  });
});
