import type { SessionEndReason, SessionStore } from '@/features/auth/sessionStore';
import { ApiError, parseProblemDetail } from './problemDetail';
import type { AuthResponse, RefreshRequest } from './types';

export type QueryParamPrimitive = string | number | boolean;
export type QueryParamValue =
  | QueryParamPrimitive
  | QueryParamPrimitive[]
  | null
  | undefined;

export interface RequestOptions {
  /** Whether to inject `Authorization: Bearer <accessToken>`. Defaults to `'bearer'`. */
  auth?: 'bearer' | 'none';
  query?: Record<string, QueryParamValue>;
  headers?: HeadersInit;
  signal?: AbortSignal;
  cache?: RequestCache;
}

export interface HttpClient {
  request<T>(method: string, path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  get<T>(path: string, options?: RequestOptions): Promise<T>;
  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  delete<T>(path: string, options?: RequestOptions): Promise<T>;
}

export interface CreateHttpClientOptions {
  /** Base API prefix. Defaults to `/api/v1`. */
  baseUrl?: string;
  sessionStore: SessionStore;
  /** Invoked once per session expiration (`identity.invalid_refresh_token` / `identity.account_inactive`). */
  onSessionExpired?: (reason: SessionEndReason) => void;
  fetchImpl?: typeof fetch;
}

function generateCorrelationId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function normalizePath(baseUrl: string, path: string, query?: Record<string, QueryParamValue>): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const fullPath = cleanPath.startsWith(`${cleanBase}/`) || cleanPath === cleanBase
    ? cleanPath
    : `${cleanBase}${cleanPath}`;

  if (!query) {
    return fullPath;
  }

  const params = new URLSearchParams();
  for (const [key, rawValue] of Object.entries(query)) {
    if (rawValue === null || rawValue === undefined || rawValue === '') {
      continue;
    }
    if (Array.isArray(rawValue)) {
      for (const item of rawValue) {
        params.append(key, String(item));
      }
    } else {
      params.append(key, String(rawValue));
    }
  }

  const qs = params.toString();
  return qs.length > 0 ? `${fullPath}?${qs}` : fullPath;
}

function toSessionEndReason(code: string | undefined): SessionEndReason {
  if (code === 'identity.account_inactive') {
    return 'identity.account_inactive';
  }
  if (code === 'identity.invalid_refresh_token') {
    return 'identity.invalid_refresh_token';
  }
  return 'session_expired';
}

/**
 * Creates the platform HTTP client targeting `/api/v1` with:
 * - Unique `X-Correlation-ID` on every call
 * - Automatic `Authorization: Bearer` injection for protected endpoints
 * - Native `FormData` multipart boundary handling (never overrides `Content-Type`)
 * - Single-flight refresh queue around `POST /api/v1/auth/refresh` so concurrent
 *   `401` responses never reuse a rotated one-time refresh token.
 */
export function createHttpClient(options: CreateHttpClientOptions): HttpClient {
  const baseUrl = options.baseUrl ?? '/api/v1';
  const fetchFn = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const { sessionStore, onSessionExpired } = options;

  let activeRefreshPromise: Promise<string> | null = null;
  let expirationNotifiedForCurrentSession = false;

  const unsubscribe = sessionStore.subscribe(() => {
    if (sessionStore.getSnapshot().isAuthenticated) {
      expirationNotifiedForCurrentSession = false;
    }
  });
  void unsubscribe;

  const notifySessionExpired = (reason: SessionEndReason) => {
    sessionStore.clearSession(reason);
    if (!expirationNotifiedForCurrentSession) {
      expirationNotifiedForCurrentSession = true;
      onSessionExpired?.(reason);
    }
  };

  const runSingleFlightRefresh = async (): Promise<string> => {
    if (activeRefreshPromise) {
      return activeRefreshPromise;
    }

    const refreshToken = sessionStore.getSnapshot().refreshToken;
    if (!refreshToken) {
      const reason: SessionEndReason = 'session_expired';
      notifySessionExpired(reason);
      throw new ApiError({
        title: 'Unauthorized',
        status: 401,
        detail: 'No refresh token is available.',
        code: 'identity.invalid_refresh_token',
      });
    }

    activeRefreshPromise = (async () => {
      const correlationId = generateCorrelationId();
      const refreshUrl = normalizePath(baseUrl, '/auth/refresh');
      const payload: RefreshRequest = { refreshToken };

      const response = await fetchFn(refreshUrl, {
        method: 'POST',
        headers: {
          Accept: 'application/json, application/problem+json',
          'Content-Type': 'application/json',
          'X-Correlation-ID': correlationId,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const apiError = await parseProblemDetail(response, correlationId);
        const reason = toSessionEndReason(apiError.code);
        notifySessionExpired(reason);
        throw apiError;
      }

      const authResponse = (await response.json()) as AuthResponse;
      sessionStore.setSession(authResponse);
      return authResponse.accessToken;
    })();

    try {
      return await activeRefreshPromise;
    } finally {
      activeRefreshPromise = null;
    }
  };

  const execute = async <T>(
    method: string,
    path: string,
    body?: unknown,
    requestOptions: RequestOptions = {},
    isRetry = false,
  ): Promise<T> => {
    const authMode = requestOptions.auth ?? 'bearer';
    const correlationId = generateCorrelationId();
    const url = normalizePath(baseUrl, path, requestOptions.query);
    const headers = new Headers(requestOptions.headers);

    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json, application/problem+json');
    }
    headers.set('X-Correlation-ID', correlationId);

    if (authMode === 'bearer') {
      const accessToken = sessionStore.getSnapshot().accessToken;
      if (accessToken) {
        headers.set('Authorization', `Bearer ${accessToken}`);
      }
    } else {
      headers.delete('Authorization');
    }

    const isFormData =
      (typeof FormData !== 'undefined' && body instanceof FormData) ||
      Object.prototype.toString.call(body) === '[object FormData]';

    let requestBody: BodyInit | undefined;
    if (isFormData) {
      // Never set Content-Type manually so the browser/runtime sets the multipart boundary.
      headers.delete('Content-Type');
      requestBody = body as BodyInit;
    } else if (body instanceof Blob || typeof body === 'string') {
      requestBody = body;
    } else if (body !== undefined && body !== null) {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      requestBody = JSON.stringify(body);
    }

    let compatibleSignal: AbortSignal | undefined;
    if (requestOptions.signal) {
      if (requestOptions.signal.aborted) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }
      if (typeof Request === 'function') {
        try {
          new Request('http://localhost', { signal: requestOptions.signal });
          compatibleSignal = requestOptions.signal;
        } catch {
          compatibleSignal = undefined;
        }
      } else {
        compatibleSignal = requestOptions.signal;
      }
    }

    const response = await fetchFn(url, {
      method,
      headers,
      body: requestBody,
      signal: compatibleSignal,
      cache: requestOptions.cache,
    });

    if (!response.ok) {
      const apiError = await parseProblemDetail(response, correlationId);

      if (response.status === 401 && authMode === 'bearer' && path !== '/auth/refresh') {
        if (
          apiError.code === 'identity.account_inactive' ||
          apiError.code === 'identity.invalid_refresh_token'
        ) {
          notifySessionExpired(toSessionEndReason(apiError.code));
          throw apiError;
        }

        if (!isRetry && sessionStore.getSnapshot().refreshToken) {
          await runSingleFlightRefresh();
          return execute<T>(method, path, body, requestOptions, true);
        }
      }

      throw apiError;
    }

    if (response.status === 204 || response.status === 205) {
      return undefined as T;
    }

    const rawText = await response.text();
    if (!rawText) {
      return undefined as T;
    }

    return JSON.parse(rawText) as T;
  };

  return {
    request<T>(method: string, path: string, body?: unknown, opts?: RequestOptions) {
      return execute<T>(method, path, body, opts);
    },
    get<T>(path: string, opts?: RequestOptions) {
      return execute<T>('GET', path, undefined, opts);
    },
    post<T>(path: string, body?: unknown, opts?: RequestOptions) {
      return execute<T>('POST', path, body, opts);
    },
    put<T>(path: string, body?: unknown, opts?: RequestOptions) {
      return execute<T>('PUT', path, body, opts);
    },
    patch<T>(path: string, body?: unknown, opts?: RequestOptions) {
      return execute<T>('PATCH', path, body, opts);
    },
    delete<T>(path: string, opts?: RequestOptions) {
      return execute<T>('DELETE', path, undefined, opts);
    },
  };
}
