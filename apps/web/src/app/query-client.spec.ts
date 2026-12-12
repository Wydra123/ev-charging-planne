import { describe, expect, it } from 'vitest';

import { ApiError, NetworkError } from '@/lib/api/errors';

import { shouldRetry } from './query-client';

describe('shouldRetry', () => {
  it.each([
    [401, 'UNAUTHENTICATED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'SLOT_TAKEN'],
    [422, 'RESERVATION_IN_PAST'],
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
