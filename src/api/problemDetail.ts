import type { ProblemDetail } from './types';

/**
 * Typed error representing an RFC 9457 `application/problem+json` response
 * (or synthesized fallback when a gateway returns non-JSON error text).
 */
export class ApiError extends Error {
  readonly status: number;
  readonly title: string;
  readonly detail: string | undefined;
  readonly code: string | undefined;
  readonly requestId: string | undefined;
  readonly instance: string | undefined;
  readonly problem: ProblemDetail;

  constructor(problem: ProblemDetail) {
    super(problem.detail ?? problem.title);
    this.name = 'ApiError';
    this.status = problem.status;
    this.title = problem.title;
    this.detail = problem.detail;
    this.code = problem.code;
    this.requestId = problem.requestId;
    this.instance = problem.instance;
    this.problem = problem;
  }
}

/** Type guard checking whether an unknown error is an {@link ApiError}. */
export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Checks whether an error is an {@link ApiError} carrying a specific backend problem `code`. */
export function hasProblemCode(error: unknown, code: string): boolean {
  return isApiError(error) && error.code === code;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Parses an unsuccessful HTTP {@link Response} into an {@link ApiError},
 * surfacing `status`, `title`, `detail`, `code`, and correlation `requestId`.
 */
export async function parseProblemDetail(
  response: Response,
  fallbackRequestId?: string,
): Promise<ApiError> {
  const headerRequestId =
    response.headers.get('X-Request-ID') ??
    response.headers.get('X-Correlation-ID') ??
    fallbackRequestId;

  const fallbackTitle = response.statusText || `HTTP ${response.status}`;

  let rawText = '';
  try {
    rawText = await response.text();
  } catch {
    rawText = '';
  }

  if (rawText.trim().length > 0) {
    try {
      const parsed: unknown = JSON.parse(rawText);
      if (isRecord(parsed)) {
        const title =
          typeof parsed.title === 'string' && parsed.title.length > 0
            ? parsed.title
            : fallbackTitle;
        const status = typeof parsed.status === 'number' ? parsed.status : response.status;
        const detail =
          typeof parsed.detail === 'string' && parsed.detail.length > 0
            ? parsed.detail
            : typeof parsed.message === 'string' && parsed.message.length > 0
              ? parsed.message
              : undefined;
        const code =
          typeof parsed.code === 'string' && parsed.code.length > 0 ? parsed.code : undefined;
        const requestId =
          typeof parsed.requestId === 'string' && parsed.requestId.length > 0
            ? parsed.requestId
            : headerRequestId;
        const instance =
          typeof parsed.instance === 'string' && parsed.instance.length > 0
            ? parsed.instance
            : undefined;
        const type = typeof parsed.type === 'string' ? parsed.type : undefined;

        const problem: ProblemDetail = {
          ...parsed,
          type,
          title,
          status,
          detail,
          code,
          requestId,
          instance,
        };
        return new ApiError(problem);
      }
    } catch {
      // Non-JSON payload; fall through to text fallback.
    }
  }

  return new ApiError({
    title: fallbackTitle,
    status: response.status,
    detail: rawText.trim() || fallbackTitle,
    requestId: headerRequestId,
  });
}
