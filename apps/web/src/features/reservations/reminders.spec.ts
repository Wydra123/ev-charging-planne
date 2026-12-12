import type { Reservation } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { KASIA } from '@/test/accounts';

import { reminderStatus, reminderTime } from './reminders';

const NOW = Date.parse('2026-12-09T13:40:00Z');

const RESERVATION: Reservation = {
  id: '9d1c7e52-0b3a-4f6e-8a2d-5c4b3a2f1e0d',
  charger: {
    id: '3b0f6a8e-2c1d-4e5f-9a7b-1c2d3e4f5a04',
    code: 'LDN-01',
    name: 'King’s Cross Rapid',
    city: 'London',
  },
  start: '2026-12-11T07:00:00.000Z',
  end: '2026-12-11T09:00:00.000Z',
  status: 'ACTIVE',
  createdAt: '2026-12-01T10:00:00.000Z',
  cancelledAt: null,
  remindAt: '2026-12-11T06:00:00.000Z',
  reminderSentAt: null,
  checkedInAt: null,
};

describe('reminderTime', () => {
  it('reminds the lead before the start, unless that has passed', () => {
    expect(reminderTime('2026-12-09T15:00:00Z', 60, NOW)).toEqual(new Date('2026-12-09T14:00:00Z'));
    expect(reminderTime('2026-12-09T14:30:00Z', 60, NOW)).toBeNull();
  });
});

describe('reminderStatus', () => {
  it('tells a reminder on, off and gone out apart', () => {
    expect(reminderStatus(RESERVATION, KASIA, NOW)).toEqual({
      kind: 'on',
      at: '2026-12-11T06:00:00.000Z',
    });
    expect(reminderStatus({ ...RESERVATION, remindAt: null }, KASIA, NOW)).toEqual({
      kind: 'off',
      at: new Date('2026-12-11T06:00:00.000Z'),
    });
    expect(
      reminderStatus({ ...RESERVATION, reminderSentAt: '2026-12-11T06:02:00.000Z' }, KASIA, NOW),
    ).toEqual({ kind: 'sent', at: '2026-12-11T06:02:00.000Z' });
  });

  it('says reminders are off in the account rather than on the reservation', () => {
    expect(reminderStatus(RESERVATION, { ...KASIA, remindLeadMin: null }, NOW)).toEqual({
      kind: 'accountOff',
    });
  });

  it('says nothing about cancelled and started reservations whose reminder did not go out', () => {
    expect(
      reminderStatus(
        { ...RESERVATION, status: 'CANCELLED', cancelledAt: '2026-12-09T10:00:00.000Z' },
        KASIA,
        NOW,
      ),
    ).toEqual({ kind: 'none' });
    expect(
      reminderStatus(
        { ...RESERVATION, start: '2026-12-09T13:00:00.000Z', end: '2026-12-09T15:00:00.000Z' },
        KASIA,
        NOW,
      ),
    ).toEqual({ kind: 'none' });
  });
});
