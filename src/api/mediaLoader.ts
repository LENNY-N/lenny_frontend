import { useEffect, useState } from 'react';
import { ApiError, parseProblemDetail } from './problemDetail';

export interface ProtectedMediaHandle {
  objectUrl: string;
  contentType: string;
  revoke: () => void;
}

function normalizeProtectedMediaPath(path: string): string {
  if (path.startsWith('/api/v1/')) {
    return path;
  }
  if (path.startsWith('/')) {
    return `/api/v1${path}`;
  }
  return `/api/v1/${path}`;
}

/**
 * Downloads a protected owner photo, request attachment, or verification evidence binary
 * with `Authorization: Bearer <accessToken>` and `Cache-Control: no-store`, returning a
 * revocable Blob Object URL.
 */
export async function fetchProtectedMediaBlobUrl(
  downloadPath: string,
  getAccessToken: () => string | null,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis),
): Promise<ProtectedMediaHandle> {
  const token = getAccessToken();
  if (!token) {
    throw new ApiError({
      title: 'Unauthorized',
      status: 401,
      detail: 'Authentication token is required to load protected media.',
      code: 'security.authentication_required',
    });
  }

  let compatibleSignal: AbortSignal | undefined;
  if (signal) {
    if (signal.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }
    if (typeof Request === 'function') {
      try {
        new Request('http://localhost', { signal });
        compatibleSignal = signal;
      } catch {
        compatibleSignal = undefined;
      }
    } else {
      compatibleSignal = signal;
    }
  }

  const url = normalizeProtectedMediaPath(downloadPath);
  const response = await fetchImpl(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Cache-Control': 'no-store',
    },
    cache: 'no-store',
    signal: compatibleSignal,
  });

  if (!response.ok) {
    throw await parseProblemDetail(response);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const contentType = response.headers.get('Content-Type') ?? blob.type ?? 'application/octet-stream';

  let revoked = false;
  return {
    objectUrl,
    contentType,
    revoke: () => {
      if (!revoked) {
        revoked = true;
        URL.revokeObjectURL(objectUrl);
      }
    },
  };
}

/**
 * Resolves a public provider profile photo URL without an Authorization header.
 * Rejects non-relative/external bucket URLs so raw S3/Supabase URLs are never constructed or trusted.
 */
export function resolvePublicProviderPhotoUrl(profilePhotoUrl: string | null | undefined): string | null {
  if (!profilePhotoUrl) {
    return null;
  }
  if (/^https?:\/\//i.test(profilePhotoUrl)) {
    return null;
  }
  return profilePhotoUrl.startsWith('/api/v1/')
    ? profilePhotoUrl
    : `/api/v1/${profilePhotoUrl.replace(/^\/+/, '')}`;
}

export interface UseProtectedMediaUrlResult {
  objectUrl: string | null;
  contentType: string | null;
  isLoading: boolean;
  error: ApiError | Error | null;
}

/**
 * React hook that loads a protected binary asset via Bearer auth and revokes its
 * Blob Object URL cleanly on path change or unmount.
 */
export function useProtectedMediaUrl(
  downloadPath: string | null | undefined,
  getAccessToken: () => string | null,
): UseProtectedMediaUrlResult {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [contentType, setContentType] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ApiError | Error | null>(null);

  useEffect(() => {
    if (!downloadPath) {
      setObjectUrl(null);
      setContentType(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    let handleToRevoke: ProtectedMediaHandle | null = null;
    let active = true;

    setIsLoading(true);
    setError(null);

    fetchProtectedMediaBlobUrl(downloadPath, getAccessToken, controller.signal)
      .then((handle) => {
        if (!active) {
          handle.revoke();
          return;
        }
        handleToRevoke = handle;
        setObjectUrl(handle.objectUrl);
        setContentType(handle.contentType);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        setObjectUrl(null);
        setContentType(null);
        setError(err instanceof Error ? err : new Error('Failed to load protected media'));
        setIsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
      handleToRevoke?.revoke();
    };
  }, [downloadPath, getAccessToken]);

  return { objectUrl, contentType, isLoading, error };
}
