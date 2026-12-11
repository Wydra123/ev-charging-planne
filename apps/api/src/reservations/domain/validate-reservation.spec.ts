import { describe, expect, it } from 'vitest';

import { DomainError } from '../../common/errors/domain-error';
import { validateReservation } from './validate-reservation';

const NOW = new Date('2027-01-10T10:00:00.000Z');

/** Runs the validation and returns the thrown domain error. */
function errorOf(start: string, hours: number, now = NOW): DomainError {
  try {
    validateReservation({ start: new Date(start), hours }, now);
  } catch (error) {
    if (error instanceof DomainError) {
      return error;
    }
    throw error;
  }
  throw new Error('expected the reservation to be rejected');
}

describe('validateReservation', () => {
  describe('accepted reservations', () => {
    it('accepts a reservation that starts exactly now', () => {
      expect(validateReservation({ start: NOW, hours: 1 }, NOW)).toEqual({
        start: NOW,
        end: new Date('2027-01-10T11:00:00.000Z'),
      });
    });

    it('accepts a start on the half hour and ends after the given hours', () => {
      const { end } = validateReservation(
        { start: new Date('2027-01-10T12:30:00Z'), hours: 6 },
        NOW,
      );

      expect(end).toEqual(new Date('2027-01-10T18:30:00Z'));
    });

    it('ends on the next day when the reservation crosses midnight', () => {
      const { end } = validateReservation(
        { start: new Date('2027-01-10T22:00:00Z'), hours: 6 },
        NOW,
      );

      expect(end).toEqual(new Date('2027-01-11T04:00:00Z'));
    });

    it('lasts the real number of hours across a UK clock change', () => {
      // Clocks go forward at 01:00 UTC on 28 March 2027 (01:00 GMT → 02:00 BST).
      const { end } = validateReservation(
        { start: new Date('2027-03-28T00:00:00Z'), hours: 3 },
        new Date('2027-03-20T00:00:00Z'),
      );

      expect(end).toEqual(new Date('2027-03-28T03:00:00Z'));
    });

    it('accepts a start exactly 30 days ahead', () => {
      expect(() =>
        validateReservation({ start: new Date('2027-02-09T10:00:00Z'), hours: 1 }, NOW),
      ).not.toThrow();
    });
  });

  describe('duration', () => {
    it.each([0, 7, 1.5, -1])('rejects %s hours with INVALID_DURATION', (hours) => {
      const error = errorOf('2027-01-10T12:00:00Z', hours);

      expect(error.code).toBe('INVALID_DURATION');
      expect(error.details).toEqual({ hours, min: 1, max: 6 });
    });
  });

  describe('start alignment', () => {
    it.each([
      ['a quarter past', '2027-01-10T10:15:00.000Z'],
      ['a second past the half hour', '2027-01-10T10:30:01.000Z'],
      ['a millisecond past the hour', '2027-01-10T11:00:00.001Z'],
    ])('rejects a start %s with INVALID_START_ALIGNMENT', (_case, start) => {
      const error = errorOf(start, 2);

      expect(error.code).toBe('INVALID_START_ALIGNMENT');
      expect(error.details).toEqual({ start, slotMinutes: 30 });
    });
  });

  describe('past', () => {
    it('rejects a reservation that started a minute ago', () => {
      const error = errorOf('2027-01-10T10:00:00.000Z', 1, new Date('2027-01-10T10:01:00Z'));

      expect(error.code).toBe('RESERVATION_IN_PAST');
      expect(error.details).toEqual({ start: '2027-01-10T10:00:00.000Z' });
    });
  });

  describe('30-day limit', () => {
    it('rejects a start half an hour after the limit with RESERVATION_TOO_FAR', () => {
      const error = errorOf('2027-02-09T10:30:00.000Z', 1);

      expect(error.code).toBe('RESERVATION_TOO_FAR');
      expect(error.details).toEqual({
        start: '2027-02-09T10:30:00.000Z',
        latestStart: '2027-02-09T10:00:00.000Z',
      });
    });
  });

  describe('order of checks', () => {
    it('reports the duration before the alignment and the past', () => {
      expect(errorOf('2027-01-09T10:15:00Z', 7).code).toBe('INVALID_DURATION');
    });

    it('reports the alignment before the past', () => {
      expect(errorOf('2027-01-09T10:15:00Z', 2).code).toBe('INVALID_START_ALIGNMENT');
    });

    it('reports the alignment before the 30-day limit', () => {
      expect(errorOf('2027-03-01T10:15:00Z', 2).code).toBe('INVALID_START_ALIGNMENT');
    });
  });

  it('gives every rejection a readable message', () => {
    expect(errorOf('2027-01-10T12:00:00Z', 7).message).toBe(
      'A reservation lasts a whole number of hours from 1 to 6.',
    );
    expect(errorOf('2027-01-09T10:00:00Z', 1).message).toBe(
      'A reservation cannot start in the past.',
    );
  });
});
