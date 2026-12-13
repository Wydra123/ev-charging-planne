import { describe, expect, it } from 'vitest';

import { RESERVATIONS } from '@/test/admin';

import {
  ADMIN_RESERVATION_TABS,
  adminReservationState,
  filterReservations,
  fullName,
  inTab,
  presence,
} from './admin-reservations';

const NOW = Date.parse('2026-12-09T13:41:07Z');
const [laterUpcoming, , todayUpcoming, ongoing, noShow, finished, cancelled] = RESERVATIONS;

function required<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error('Missing fixture');
  }
  return value;
}

describe('adminReservationState', () => {
  it('tells an active reservation by its hours and the rest by their status', () => {
    expect(RESERVATIONS.map((each) => adminReservationState(each, NOW))).toEqual([
      'upcoming',
      'upcoming',
      'upcoming',
      'inProgress',
      'noShow',
      'finished',
      'cancelled',
      'noShow',
      'noShow',
    ]);
  });

  it('counts a reservation starting this minute as in progress', () => {
    expect(adminReservationState(required(todayUpcoming), Date.parse('2026-12-09T19:00:00Z'))).toBe(
      'inProgress',
    );
  });
});

describe('presence', () => {
  it('gives the check-in window of a reservation not confirmed yet', () => {
    expect(presence(required(todayUpcoming), NOW)).toEqual({
      kind: 'waiting',
      from: Date.parse('2026-12-09T18:45:00Z'),
      until: Date.parse('2026-12-09T19:15:00Z'),
    });
  });

  it('says when and how arrival was confirmed', () => {
    expect(presence(required(ongoing), NOW)).toEqual({
      kind: 'confirmed',
      at: '2026-12-09T12:41:00.000Z',
      method: 'CODE',
    });
    expect(presence(required(finished), NOW)).toMatchObject({ method: 'LOCATION' });
  });

  it('marks a missed arrival, an unconfirmed past one and a cancellation', () => {
    expect(presence(required(noShow), NOW)).toEqual({
      kind: 'absent',
      until: Date.parse('2026-12-09T10:15:00Z'),
    });
    expect(presence({ ...required(finished), checkedInAt: null }, NOW)).toEqual({
      kind: 'unconfirmed',
    });
    expect(presence(required(cancelled), NOW)).toEqual({ kind: 'cancelled', by: 'USER' });
  });
});

describe('inTab', () => {
  it('splits the reservations into the design’s tabs', () => {
    const counts = ADMIN_RESERVATION_TABS.map(
      (tab) => RESERVATIONS.filter((each) => inTab(tab, each, NOW)).length,
    );
    expect(counts).toEqual([9, 4, 3, 3, 1]);
    expect(inTab('today', required(laterUpcoming), NOW)).toBe(false);
  });
});

describe('filterReservations', () => {
  it('finds a reservation by its number, the client’s name or e-mail in any case', () => {
    const codes = (query: string) =>
      filterReservations(RESERVATIONS, { query, chargerId: '' }).map((each) => each.id);
    expect(codes(' r-x09p ')).toEqual([required(ongoing).id]);
    expect(codes('marek lis')).toEqual([required(ongoing).id]);
    expect(codes('OLA@EXAMPLE')).toHaveLength(2);
    expect(codes('')).toHaveLength(9);
  });

  it('keeps the reservations of one charger', () => {
    const london = required(laterUpcoming).charger.id;
    expect(filterReservations(RESERVATIONS, { query: '', chargerId: london })).toHaveLength(3);
  });
});

describe('fullName', () => {
  it('leaves out a missing last name', () => {
    expect(fullName({ firstName: 'Piotr', lastName: null })).toBe('Piotr');
  });
});
