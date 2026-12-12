import type { Reservation } from '@ev/shared';
import { createColors } from 'picocolors';
import { describe, expect, it } from 'vitest';

import { formatReservations, reservationState } from './format-reservations';

const plain = createColors(false);

const reservation: Reservation = {
  id: '9d1c7e52-0b3a-4f6e-8a2d-5c4b3a2f1e0d',
  charger: {
    id: '3f2b8c1e-6a4d-4e8f-9b7a-2c5d1e0f4a6b',
    code: 'LDN-01',
    name: 'King’s Cross Rapid',
    city: 'London',
  },
  start: '2027-01-10T10:00:00.000Z',
  end: '2027-01-10T12:00:00.000Z',
  status: 'ACTIVE',
  createdAt: '2027-01-09T08:00:00.000Z',
  cancelledAt: null,
  remindAt: null,
  reminderSentAt: null,
  checkedInAt: null,
};

describe('reservationState', () => {
  it.each([
    ['2027-01-10T09:59:59.999Z', 'Upcoming'],
    ['2027-01-10T10:00:00.000Z', 'In progress'],
    ['2027-01-10T11:59:59.999Z', 'In progress'],
    ['2027-01-10T12:00:00.000Z', 'Finished'],
  ])('at %s an active reservation is %s', (now, state) => {
    expect(reservationState(reservation, new Date(now))).toBe(state);
  });

  it('calls a cancelled reservation Cancelled whatever the time', () => {
    const cancelled = { ...reservation, status: 'CANCELLED' as const };

    expect(reservationState(cancelled, new Date('2027-01-10T08:00:00Z'))).toBe('Cancelled');
    expect(reservationState(cancelled, new Date('2027-01-11T08:00:00Z'))).toBe('Cancelled');
  });

  it('calls a reservation without a confirmed arrival a No-show (D-198)', () => {
    const noShow = { ...reservation, status: 'NO_SHOW' as const };

    expect(reservationState(noShow, new Date('2027-01-10T10:20:00Z'))).toBe('No-show');
  });
});

describe('formatReservations', () => {
  it('shows the full id, the charger, the UTC time and the state', () => {
    const table = formatReservations([reservation], new Date('2027-01-10T08:00:00Z'), plain);

    expect(table).toMatch(/ID\s*│\s*Charger\s*│\s*Time\s*│\s*State/);
    expect(table).toMatch(
      /9d1c7e52-0b3a-4f6e-8a2d-5c4b3a2f1e0d\s*│\s*LDN-01 King’s Cross Rapid\s*│\s*2027-01-10 10:00–12:00 UTC\s*│\s*Upcoming/,
    );
  });

  it('says so when there are no reservations', () => {
    expect(formatReservations([], new Date('2027-01-10T08:00:00Z'), plain)).toBe(
      'No reservations yet.',
    );
  });
});
