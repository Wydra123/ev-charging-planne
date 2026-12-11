import { ErrorCode } from '@ev/shared';
import { describe, expect, it } from 'vitest';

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
    ['NOT_FOUND', 1],
    ['INSUFFICIENT_DATA', 3],
    ['UPSTREAM_UNAVAILABLE', 3],
    ['INTERNAL_ERROR', 4],
  ] as const)('exits with %i for %s', (code, exitCode) => {
    expect(exitCodeFor(new TestDomainError(code))).toBe(exitCode);
  });

  it('exits with 4 for an error that is not a domain error', () => {
    expect(exitCodeFor(new Error('boom'))).toBe(4);
    expect(exitCodeFor('boom')).toBe(4);
  });
});
