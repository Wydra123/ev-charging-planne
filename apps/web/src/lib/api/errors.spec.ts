import { describe, expect, it } from 'vitest';

import { ApiError, isConnectionError, NetworkError } from './errors';

describe('isConnectionError', () => {
  it('treats a request without an answer as a lost connection', () => {
    expect(isConnectionError(new NetworkError('No answer to GET /api/me'))).toBe(true);
  });

  it.each([502, 503, 504])('treats a %i page from the proxy as a lost connection', (status) => {
    const proxyPage = new ApiError(status, 'INTERNAL_ERROR', 'Unexpected response');

    expect(isConnectionError(proxyPage)).toBe(true);
  });

  it.each([
    ['the Carbon Intensity API is down', new ApiError(503, 'UPSTREAM_UNAVAILABLE', 'Down')],
    ['there is too little data', new ApiError(503, 'INSUFFICIENT_DATA', 'Too little data')],
    ['the API fails', new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong')],
    ['the visitor is a guest', new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.')],
  ])('leaves it to the screen when %s', (_case, error) => {
    expect(isConnectionError(error)).toBe(false);
  });

  it('does not treat a cancelled request or another error as a lost connection', () => {
    expect(isConnectionError(new DOMException('Aborted', 'AbortError'))).toBe(false);
    expect(isConnectionError(new Error('Bug'))).toBe(false);
    expect(isConnectionError(undefined)).toBe(false);
  });
});
