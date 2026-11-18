import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { fetchProtectedMediaBlobUrl, resolvePublicProviderPhotoUrl } from '@/api/mediaLoader';
import { server } from '../setup';

describe('Protected and public binary media loader', () => {
  it('fetches protected owner/attachment/evidence media with Bearer auth and Cache-Control: no-store and returns revocable Blob Object URL', async () => {
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:http://localhost/photo-1');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    let seenAuth: string | null = null;
    let seenCacheControl: string | null = null;

    server.use(
      http.get('/api/v1/me/profile-photo', ({ request }) => {
        seenAuth = request.headers.get('Authorization');
        seenCacheControl = request.headers.get('Cache-Control');
        return new HttpResponse(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      }),
    );

    const handle = await fetchProtectedMediaBlobUrl(
      '/api/v1/me/profile-photo?v=8e22f4b8-5c50-4f42-9fdf-9db675e152ef',
      () => 'jwt-token-123',
    );

    expect(seenAuth).toBe('Bearer jwt-token-123');
    expect(seenCacheControl).toBe('no-store');
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(handle.objectUrl).toBe('blob:http://localhost/photo-1');
    expect(handle.contentType).toBe('image/png');

    handle.revoke();
    expect(revokeSpy).toHaveBeenCalledWith('blob:http://localhost/photo-1');
  });

  it('throws ApiError when protected evidence download returns 403 FORBIDDEN_VERIFICATION_ACCESS', async () => {
    server.use(
      http.get('/api/v1/verifications/evidence/:evidenceId/content', () =>
        HttpResponse.json(
          {
            title: 'Forbidden',
            status: 403,
            detail: 'Evidence belongs to another user.',
            code: 'FORBIDDEN_VERIFICATION_ACCESS',
            requestId: 'req-forbidden-ev',
          },
          { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    await expect(
      fetchProtectedMediaBlobUrl(
        '/api/v1/verifications/evidence/22222222-2222-2222-2222-222222222222/content',
        () => 'jwt-token-123',
      ),
    ).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN_VERIFICATION_ACCESS',
    });
  });

  it('resolves relative public provider photo paths without constructing raw Supabase URLs', () => {
    expect(
      resolvePublicProviderPhotoUrl('/api/v1/providers/11111111-1111-1111-1111-111111111111/profile-photo?v=1'),
    ).toBe('/api/v1/providers/11111111-1111-1111-1111-111111111111/profile-photo?v=1');

    expect(resolvePublicProviderPhotoUrl(null)).toBeNull();
    expect(resolvePublicProviderPhotoUrl('https://s3.supabase.co/private/key.png')).toBeNull();
  });
});
