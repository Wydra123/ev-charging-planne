import type { ErrorCode } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { ApiError, NetworkError } from '@/lib/api/errors';

import { checkInProblem } from './check-in-problem';

describe('checkInProblem', () => {
  it('reads how far from the charger the driver is', () => {
    const error = new ApiError(422, 'TOO_FAR_FROM_CHARGER', 'Too far.', {
      distanceM: 2300,
      maxDistanceM: 150,
    });

    expect(checkInProblem(error)).toEqual({ kind: 'tooFar', distanceM: 2300 });
  });

  it('reads the attempts left after a wrong code', () => {
    const error = new ApiError(422, 'INVALID_CHARGER_CODE', 'Wrong code.', { attemptsLeft: 3 });

    expect(checkInProblem(error)).toEqual({ kind: 'wrongCode', attemptsLeft: 3 });
  });

  it('goes without the numbers when the details are missing', () => {
    expect(checkInProblem(new ApiError(422, 'TOO_FAR_FROM_CHARGER', 'Too far.'))).toEqual({
      kind: 'tooFar',
      distanceM: null,
    });
    expect(checkInProblem(new ApiError(422, 'INVALID_CHARGER_CODE', 'Wrong code.'))).toEqual({
      kind: 'wrongCode',
      attemptsLeft: null,
    });
  });

  it.each<[ErrorCode, number, string]>([
    ['TOO_MANY_ATTEMPTS', 429, 'tooManyAttempts'],
    ['CHECK_IN_NOT_OPEN', 409, 'notOpen'],
    ['CHECK_IN_CLOSED', 409, 'outdated'],
    ['RESERVATION_CANCELLED', 409, 'outdated'],
    ['NOT_FOUND', 404, 'outdated'],
    ['VALIDATION_ERROR', 400, 'generic'],
    ['INTERNAL_ERROR', 500, 'generic'],
  ])('reads %s as %s', (code, status, kind) => {
    expect(checkInProblem(new ApiError(status, code, 'Refused.'))).toEqual({ kind });
  });

  it('tells a lost connection apart', () => {
    expect(checkInProblem(new NetworkError('Failed to fetch'))).toEqual({ kind: 'connection' });
  });
});
