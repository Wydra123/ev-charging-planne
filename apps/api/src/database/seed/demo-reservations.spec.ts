import { describe, expect, it } from 'vitest';

import { validateReservation } from '../../reservations/domain/validate-reservation';
import { demoReservations } from './demo-reservations';
import { SAMPLE_CHARGERS } from './sample-chargers';

const NOW = new Date('2027-01-10T20:40:00Z');
const HOUR_MS = 60 * 60 * 1000;

describe('demoReservations (D-146)', () => {
  const reservations = demoReservations(NOW);
  const upcoming = reservations.filter((reservation) => reservation.start > NOW);
  const past = reservations.filter((reservation) => reservation.end <= NOW);

  it('places three upcoming and two past reservations around now', () => {
    expect(
      reservations.map(({ chargerCode, start, end }) => [
        chargerCode,
        start.toISOString(),
        end.toISOString(),
      ]),
    ).toEqual([
      // 21:00 is the next full hour; the first one starts three hours later.
      ['LDN-01', '2027-01-11T00:00:00.000Z', '2027-01-11T02:00:00.000Z'],
      ['LDN-01', '2027-01-12T07:00:00.000Z', '2027-01-12T09:00:00.000Z'],
      ['BRS-01', '2027-01-13T16:00:00.000Z', '2027-01-13T18:00:00.000Z'],
      ['MAN-01', '2027-01-09T10:00:00.000Z', '2027-01-09T12:00:00.000Z'],
      ['EDI-01', '2027-01-07T14:00:00.000Z', '2027-01-07T16:00:00.000Z'],
    ]);
    expect(upcoming).toHaveLength(3);
    expect(past).toHaveLength(2);
  });

  it('reminds an hour before two upcoming reservations, and shows a reminder that went out', () => {
    expect(
      reservations.map(({ remindAt, reminderSentAt }) => [
        remindAt?.toISOString() ?? null,
        reminderSentAt?.toISOString() ?? null,
      ]),
    ).toEqual([
      ['2027-01-10T23:00:00.000Z', null],
      ['2027-01-12T06:00:00.000Z', null],
      [null, null],
      ['2027-01-09T09:00:00.000Z', '2027-01-09T09:00:00.000Z'],
      [null, null],
    ]);
  });

  it('cancels only one past reservation, after it was made and before it started', () => {
    const cancelled = reservations.filter((reservation) => reservation.cancelledAt);

    expect(cancelled).toHaveLength(1);
    const [only] = cancelled;
    expect(only && past.includes(only)).toBe(true);
    expect(only?.cancelledAt?.getTime()).toBeGreaterThan(only?.createdAt.getTime() ?? Infinity);
    expect(only?.cancelledAt?.getTime()).toBeLessThan(only?.start.getTime() ?? -Infinity);
  });

  it('makes upcoming reservations that the booking rules accept', () => {
    for (const reservation of upcoming) {
      const hours = (reservation.end.getTime() - reservation.start.getTime()) / HOUR_MS;
      expect(() => validateReservation({ start: reservation.start, hours }, NOW)).not.toThrow();
    }
  });

  it.each([
    ['just after midnight', '2027-01-10T00:05:00Z'],
    ['on the hour', '2027-01-10T12:00:00Z'],
    ['just before midnight', '2027-01-10T23:59:00Z'],
  ])('keeps three in the future and two over, none in progress, when seeded %s', (_case, now) => {
    const seededAt = new Date(now);

    const all = demoReservations(seededAt);

    expect(all.filter((reservation) => reservation.start > seededAt)).toHaveLength(3);
    expect(all.filter((reservation) => reservation.end <= seededAt)).toHaveLength(2);
  });

  it('uses sample chargers and never overlaps two reservations of one charger', () => {
    const codes = new Set(SAMPLE_CHARGERS.map((charger) => charger.code));
    for (const [index, a] of reservations.entries()) {
      expect(codes).toContain(a.chargerCode);
      for (const b of reservations.slice(index + 1)) {
        const overlap = a.chargerCode === b.chargerCode && a.start < b.end && b.start < a.end;
        expect(overlap).toBe(false);
      }
    }
  });
});
