import { ErrorCode } from '@ev/shared';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { DomainError } from '../common/errors/domain-error';
import { exitCodeFor } from './exit-codes';

class TestDomainError extends DomainError {
  constructor(readonly code: ErrorCode) {
    super(`Test error ${code}`);
  }
}

describe('exitCodeFor', () => {
  // Expected codes written out from the D-31 table, not taken from the mapping under test.
  it.each([
    ['VALIDATION_ERROR', 1],
    ['MISSING_CLIENT_ID', 1],
    ['UNAUTHENTICATED', 1],
    ['INVALID_CREDENTIALS', 1],
    ['FORBIDDEN', 1],
    ['EMAIL_TAKEN', 1],
    ['RESERVATION_IN_PAST', 1],
    ['INVALID_DURATION', 1],
    ['INVALID_START_ALIGNMENT', 1],
    ['RESERVATION_TOO_FAR', 1],
    ['NOT_FOUND', 1],
    ['SLOT_TAKEN', 2],
    ['RESERVATION_STARTED', 2],
    ['INSUFFICIENT_DATA', 3],
    ['UPSTREAM_UNAVAILABLE', 3],
    ['INTERNAL_ERROR', 4],
  ] as const)('exits with %i for %s', (code, exitCode) => {
    expect(exitCodeFor(new TestDomainError(code))).toBe(exitCode);
  });

  it('exits with 1 for invalid input (ZodError), like 400 over HTTP', () => {
    const result = z.number().max(6).safeParse(7);

    expect(result.success).toBe(false);
    expect(exitCodeFor(result.error)).toBe(1);
  });

  it('exits with 4 for an error that is not a domain error', () => {
    expect(exitCodeFor(new Error('boom'))).toBe(4);
    expect(exitCodeFor('boom')).toBe(4);
  });
});
