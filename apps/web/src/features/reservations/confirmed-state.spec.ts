import { describe, expect, it } from 'vitest';

import { confirmedState } from './confirmed-state';

const NOW = Date.parse('2026-12-09T13:40:00Z');
const TOMORROW_NIGHT = {
  start: '2026-12-10T03:00:00Z',
  end: '2026-12-10T06:00:00Z',
  status: 'ACTIVE',
} as const;

describe('confirmedState', () => {
  it('counts the time to the start', () => {
    expect(confirmedState(TOMORROW_NIGHT, NOW)).toEqual({
      kind: 'upcoming',
      days: 0,
      hours: 13,
      minutes: 20,
    });
  });

  it('rounds the time up to a whole minute, so it never says 0 min before the start', () => {
    expect(confirmedState(TOMORROW_NIGHT, Date.parse('2026-12-10T02:59:30Z'))).toEqual({
      kind: 'upcoming',
      days: 0,
      hours: 0,
      minutes: 1,
    });
  });

  it('counts days for a reservation further ahead', () => {
    const later = { ...TOMORROW_NIGHT, start: '2026-12-20T15:00:00Z', end: '2026-12-20T16:00:00Z' };

    expect(confirmedState(later, NOW)).toEqual({
      kind: 'upcoming',
      days: 11,
      hours: 1,
      minutes: 20,
    });
  });

  it('knows a reservation under way, one that has ended and a cancelled one', () => {
    expect(confirmedState(TOMORROW_NIGHT, Date.parse('2026-12-10T03:00:00Z'))).toEqual({
      kind: 'ongoing',
    });
    expect(confirmedState(TOMORROW_NIGHT, Date.parse('2026-12-10T06:00:00Z'))).toEqual({
      kind: 'ended',
    });
    expect(confirmedState({ ...TOMORROW_NIGHT, status: 'CANCELLED' }, NOW)).toEqual({
      kind: 'cancelled',
    });
    expect(confirmedState({ ...TOMORROW_NIGHT, status: 'NO_SHOW' }, NOW)).toEqual({
      kind: 'noShow',
    });
  });
});
