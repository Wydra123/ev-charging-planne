import type { ErrorCode } from '@ev/shared';

/**
 * The API answered with an error (D-31). Screens translate the message by `code`; `message` is
 * the API's English fallback. A response the API could not have sent in this shape (a proxy's
 * HTML page, a body that breaks the shared schema) arrives as `INTERNAL_ERROR` with the reason in
 * `cause`.
 */
export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
    options?: { cause?: unknown },
  ) {
    super(message, options);
  }
}

/** The request never got an answer: no network, a CORS refusal, or the API is down. */
export class NetworkError extends Error {
  override readonly name = 'NetworkError';

  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
  }
}

/** What the reverse proxy in front of the API answers when the API container is down or slow. */
const GATEWAY_STATUSES: ReadonlySet<number> = new Set([502, 503, 504]);

/**
 * Whether the error means the web app cannot reach the API at all (D-50): no answer, or the
 * proxy's own error page. The API's own 503s (`UPSTREAM_UNAVAILABLE`, `INSUFFICIENT_DATA`) come
 * in the API format and are the screen's to explain; the API sends `INTERNAL_ERROR` only as 500,
 * so `INTERNAL_ERROR` with a gateway status can only be the proxy's page.
 */
export function isConnectionError(error: unknown): boolean {
  if (error instanceof NetworkError) {
    return true;
  }
  return (
    error instanceof ApiError &&
    error.code === 'INTERNAL_ERROR' &&
    GATEWAY_STATUSES.has(error.status)
  );
}
