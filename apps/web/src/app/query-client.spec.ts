import { describe, expect, it } from 'vitest';

import { ME_QUERY_KEY } from '@/features/account/use-me';
import { ApiError, NetworkError } from '@/lib/api/errors';
import { KASIA } from '@/test/accounts';

import { createQueryClient, shouldRetry } from './query-client';

describe('createQueryClient', () => {
  const sessionEnded = new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.');

  it('forgets the account when a query is refused for want of a session', async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(ME_QUERY_KEY, KASIA);

    await queryClient
      .fetchQuery({ queryKey: ['reservations'], queryFn: () => Promise.reject(sessionEnded) })
      .catch(() => undefined);

    expect(queryClient.getQueryData(ME_QUERY_KEY)).toBeNull();
  });

  it('forgets the account when a change is refused for want of a session', async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(ME_QUERY_KEY, KASIA);
    const mutation = queryClient
      .getMutationCache()
      .build(queryClient, { mutationFn: () => Promise.reject(sessionEnded) });

    await mutation.execute(undefined).catch(() => undefined);

    expect(queryClient.getQueryData(ME_QUERY_KEY)).toBeNull();
  });

  it('keeps the account after any other error', async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(ME_QUERY_KEY, KASIA);
    const notFound = new ApiError(404, 'NOT_FOUND', 'No such reservation.');

    await queryClient
      .fetchQuery({ queryKey: ['reservation'], queryFn: () => Promise.reject(notFound) })
      .catch(() => undefined);

    expect(queryClient.getQueryData(ME_QUERY_KEY)).toEqual(KASIA);
  });
});

describe('shouldRetry', () => {
  it.each([
    [401, 'UNAUTHENTICATED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'SLOT_TAKEN'],
    [422, 'RESERVATION_IN_PAST'],
    [503, 'INSUFFICIENT_DATA'],
  ] as const)('does not try again after %i %s, which would come back the same', (status, code) => {
    expect(shouldRetry(0, new ApiError(status, code, 'No.'))).toBe(false);
  });

  it.each([
    ['a server error', new ApiError(500, 'INTERNAL_ERROR', 'Boom.')],
    ['missing forecast data', new ApiError(503, 'UPSTREAM_UNAVAILABLE', 'Later.')],
    ['an error page from a proxy', new ApiError(502, 'INTERNAL_ERROR', 'HTTP 502')],
    ['a lost connection', new NetworkError('No answer.')],
  ])('tries again after %s', (_case, error) => {
    expect(shouldRetry(0, error)).toBe(true);
  });

  it('gives up after three more tries', () => {
    const error = new NetworkError('No answer.');

    expect(shouldRetry(2, error)).toBe(true);
    expect(shouldRetry(3, error)).toBe(false);
  });
});
