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
