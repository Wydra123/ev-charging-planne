import type { ErrorCode } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { ApiError, NetworkError } from '@/lib/api/errors';

import { reservationProblem } from './reservation-problem';

const conflict = { start: '2026-12-10T04:00:00Z', end: '2026-12-10T06:00:00Z' };

describe('reservationProblem', () => {
  it('reads the conflicting interval of a taken slot', () => {
    const error = new ApiError(409, 'SLOT_TAKEN', 'Taken.', { conflict });

    expect(reservationProblem(error)).toEqual({ kind: 'slotTaken', conflict });
  });

  it.each([
    ['without details', undefined],
    ['with details of another shape', { conflict: { start: 'yesterday' } }],
  ])('reports a taken slot %s without an interval', (_case, details) => {
    const error = new ApiError(409, 'SLOT_TAKEN', 'Taken.', details);

    expect(reservationProblem(error)).toEqual({ kind: 'slotTaken', conflict: null });
  });

  it.each<[ErrorCode, number, string]>([
    ['RESERVATION_IN_PAST', 422, 'past'],
    ['RESERVATION_TOO_FAR', 422, 'tooFar'],
    ['INVALID_DURATION', 422, 'invalidTerm'],
    ['INVALID_START_ALIGNMENT', 422, 'invalidTerm'],
    ['VALIDATION_ERROR', 400, 'invalidTerm'],
    ['NOT_FOUND', 404, 'chargerGone'],
    ['INTERNAL_ERROR', 500, 'generic'],
  ])('reads %s as %s', (code, status, kind) => {
    expect(reservationProblem(new ApiError(status, code, 'Refused.'))).toEqual({ kind });
  });

  it('tells a lost connection apart', () => {
    expect(reservationProblem(new NetworkError('Failed to fetch'))).toEqual({
      kind: 'connection',
    });
    expect(reservationProblem(new ApiError(502, 'INTERNAL_ERROR', 'Bad gateway'))).toEqual({
      kind: 'connection',
    });
  });
});
