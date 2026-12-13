import type { ErrorCode } from '@ev/shared';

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

export class NetworkError extends Error {
  override readonly name = 'NetworkError';

  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
  }
}

const GATEWAY_STATUSES: ReadonlySet<number> = new Set([502, 503, 504]);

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
