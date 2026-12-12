import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { ME_QUERY_KEY } from '@/features/account/use-me';
import { ApiError } from '@/lib/api/errors';

const MAX_RETRIES = 3;

/**
 * Whether a failed query is worth another try. An answer of 4xx (not signed in, not found, a
 * conflict) would come back the same, so it is shown at once, and so would a forecast too short
 * for the charging window (`INSUFFICIENT_DATA`, a 503); a lost connection or a server error may pass.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (
    error instanceof ApiError &&
    ((error.status >= 400 && error.status < 500) || error.code === 'INSUFFICIENT_DATA')
  ) {
    return false;
  }
  return failureCount < MAX_RETRIES;
}

export function createQueryClient(): QueryClient {
  // A request refused for want of a session means the session has ended (expired, signed out
  // elsewhere): the account is forgotten, and pages that need one send the visitor to /login.
  const forgetEndedSession = (error: unknown) => {
    if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') {
      queryClient.setQueryData(ME_QUERY_KEY, null);
    }
  };
  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError: forgetEndedSession }),
    mutationCache: new MutationCache({ onError: forgetEndedSession }),
    defaultOptions: { queries: { retry: shouldRetry } },
  });
  return queryClient;
}
