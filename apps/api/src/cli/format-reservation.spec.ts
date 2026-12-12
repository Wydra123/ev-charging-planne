import type { Reservation } from '@ev/shared';
import { createColors } from 'picocolors';
import { describe, expect, it } from 'vitest';

import { formatConflictHint, formatReservedConfirmation } from './format-reservation';

const colors = createColors(false);

const reservation: Reservation = {
  id: '5a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
  charger: {
    id: '3f2b8c1e-6a4d-4e8f-9b7a-2c5d1e0f4a6b',
    code: 'LDN-01',
    name: 'King’s Cross Rapid',
    city: 'London',
  },
  start: '2027-07-10T09:00:00.000Z',
  end: '2027-07-10T11:00:00.000Z',
  status: 'ACTIVE',
  createdAt: '2027-07-01T08:00:00.000Z',
  cancelledAt: null,
  remindAt: null,
  reminderSentAt: null,
  checkedInAt: null,
};

describe('formatReservedConfirmation', () => {
  it('shows the charger, the time in UTC and in UK time, and the id', () => {
    expect(formatReservedConfirmation(reservation, colors)).toBe(
      [
        'Reserved LDN-01 King’s Cross Rapid, London',
        '  2027-07-10 09:00–11:00 UTC (2027-07-10 10:00–12:00 UK time)',
        '  Reservation id 5a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
      ].join('\n'),
    );
  });
});

describe('formatConflictHint', () => {
  it('shows the booking that is in the way', () => {
    expect(
      formatConflictHint({
        start: new Date('2027-01-10T10:00:00Z'),
        end: new Date('2027-01-10T12:00:00Z'),
      }),
    ).toBe(
      'Already booked 2027-01-10 10:00–12:00 UTC (2027-01-10 10:00–12:00 UK time). Choose another time or charger.',
    );
  });

  it('suggests trying again when the other booking is already gone', () => {
    expect(formatConflictHint(undefined)).toBe(
      'Try again: the other reservation was just cancelled.',
    );
  });
});
