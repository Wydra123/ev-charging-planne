import type { Reservation } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { canCancel, reservationHours, reservationState, reservationTabs } from './my-reservations';

// 13:40 in the UK (GMT in December), as in the design.
const NOW = Date.parse('2026-12-09T13:40:00Z');

function reservation(
  start: string,
  end: string,
  overrides: Partial<Reservation> = {},
): Reservation {
  return {
    id: crypto.randomUUID(),
    charger: {
      id: crypto.randomUUID(),
      code: 'LDN-01',
      name: 'King’s Cross Rapid',
      city: 'London',
    },
    start,
    end,
    status: 'ACTIVE',
    createdAt: '2026-12-01T10:00:00Z',
    cancelledAt: null,
    remindAt: null,
    reminderSentAt: null,
    checkedInAt: null,
    ...overrides,
  };
}

describe('reservationState', () => {
  it.each([
    ['2026-12-09T19:00:00Z', '2026-12-09T21:00:00Z', 'today'],
    ['2026-12-10T07:00:00Z', '2026-12-10T09:00:00Z', 'upcoming'],
    ['2026-12-09T13:00:00Z', '2026-12-09T15:00:00Z', 'inProgress'],
    ['2026-12-09T13:40:00Z', '2026-12-09T15:40:00Z', 'inProgress'],
    ['2026-12-09T11:40:00Z', '2026-12-09T13:40:00Z', 'finished'],
  ] as const)('tells %s–%s apart as %s', (start, end, state) => {
    expect(reservationState(reservation(start, end), NOW)).toBe(state);
  });

  it('calls a cancelled reservation cancelled, whenever it was meant to be', () => {
    const cancelled = reservation('2026-12-10T07:00:00Z', '2026-12-10T09:00:00Z', {
      status: 'CANCELLED',
      cancelledAt: '2026-12-08T10:00:00Z',
    });

    expect(reservationState(cancelled, NOW)).toBe('cancelled');
  });

  it('calls a reservation without a confirmed arrival a no-show and keeps it with the past (D-198)', () => {
    const missed = reservation('2026-12-09T13:00:00Z', '2026-12-09T15:00:00Z', {
      status: 'NO_SHOW',
    });

    expect(reservationState(missed, NOW)).toBe('noShow');
    expect(reservationTabs([missed], NOW).past).toEqual([missed]);
    expect(canCancel(missed, NOW)).toBe(false);
  });

  it('counts the day on the UK clock, not in UTC', () => {
    // 23:00 BST on 29 June; 00:30 BST on 30 June is still 29 June in UTC.
    const now = Date.parse('2026-06-29T22:00:00Z');
    const afterMidnight = reservation('2026-06-29T23:30:00Z', '2026-06-30T00:30:00Z');

    expect(reservationState(afterMidnight, now)).toBe('upcoming');
  });
});

describe('canCancel', () => {
  it('lets only an active reservation that has not started yet be cancelled', () => {
    expect(canCancel(reservation('2026-12-09T14:00:00Z', '2026-12-09T15:00:00Z'), NOW)).toBe(true);
    expect(canCancel(reservation('2026-12-09T13:40:00Z', '2026-12-09T14:40:00Z'), NOW)).toBe(false);
    expect(
      canCancel(
        reservation('2026-12-09T14:00:00Z', '2026-12-09T15:00:00Z', {
          status: 'CANCELLED',
          cancelledAt: '2026-12-09T12:00:00Z',
        }),
        NOW,
      ),
    ).toBe(false);
  });
});

describe('reservationHours', () => {
  it('gives the booked hours, also across a change of the clocks', () => {
    expect(reservationHours(reservation('2026-12-09T19:00:00Z', '2026-12-09T21:00:00Z'))).toBe(2);
    // 25 October 2026: the UK clocks go back at 02:00 BST, yet 00:00–03:00 UTC is still 3 h.
    expect(reservationHours(reservation('2026-10-25T00:00:00Z', '2026-10-25T03:00:00Z'))).toBe(3);
  });
});

describe('reservationTabs', () => {
  it('keeps what is not over in the upcoming tab, soonest first, and the rest in the past one, latest first', () => {
    const lastWeek = reservation('2026-12-03T08:00:00Z', '2026-12-03T09:00:00Z', {
      status: 'CANCELLED',
      cancelledAt: '2026-12-02T10:00:00Z',
    });
    const monday = reservation('2026-12-07T18:00:00Z', '2026-12-07T20:00:00Z');
    const now = reservation('2026-12-09T13:00:00Z', '2026-12-09T15:00:00Z');
    const tonight = reservation('2026-12-09T19:00:00Z', '2026-12-09T21:00:00Z');
    const cancelledFriday = reservation('2026-12-11T07:00:00Z', '2026-12-11T09:00:00Z', {
      status: 'CANCELLED',
      cancelledAt: '2026-12-09T09:00:00Z',
    });
    const saturday = reservation('2026-12-12T16:00:00Z', '2026-12-12T18:00:00Z');

    const tabs = reservationTabs([lastWeek, monday, now, tonight, cancelledFriday, saturday], NOW);

    expect(tabs.upcoming).toEqual([now, tonight, saturday]);
    expect(tabs.past).toEqual([cancelledFriday, monday, lastWeek]);
  });

  it('gives two empty tabs for an account without reservations', () => {
    expect(reservationTabs([], NOW)).toEqual({ upcoming: [], past: [] });
  });
});
