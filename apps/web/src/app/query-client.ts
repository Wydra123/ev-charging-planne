import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { ME_QUERY_KEY } from '@/features/account/use-me';
import { ApiError } from '@/lib/api/errors';

const MAX_RETRIES = 3;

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
