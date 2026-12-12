import { QueryClient } from '@tanstack/react-query';

import { ApiError } from '@/lib/api/errors';

const MAX_RETRIES = 3;

/**
 * Whether a failed query is worth another try. An answer of 4xx (not signed in, not found, a
 * conflict) would come back the same, so it is shown at once; a lost connection or a server
 * error may pass.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    return false;
  }
  return failureCount < MAX_RETRIES;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: shouldRetry } } });
}
