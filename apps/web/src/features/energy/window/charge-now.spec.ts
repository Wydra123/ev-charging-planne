import type { CleanShareSlot } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { ENERGY_SLOTS } from '@/test/energy-slots';

import { chargeNow } from './charge-now';

const NOW = Date.parse('2026-12-09T13:40:00Z');

describe('chargeNow', () => {
  it('averages the first half-hours of the forecast over the hours of charging', () => {
    // The design: 53.8, 51.8, 50.6, 49.9, 49.3, 48.8 → 304.2 / 6.
    expect(chargeNow(ENERGY_SLOTS.slots, 3, NOW)).toEqual({
      start: '2026-12-09T14:00:00.000Z',
      end: '2026-12-09T17:00:00.000Z',
      cleanShare: 50.7,
    });
  });

  it('starts at now when the forecast does', () => {
    const now = Date.parse('2026-12-09T14:00:00Z');

    expect(chargeNow(ENERGY_SLOTS.slots, 1, now)?.start).toBe('2026-12-09T14:00:00.000Z');
  });

  it('has no answer when the forecast starts later than the next half-hour', () => {
    const now = Date.parse('2026-12-09T13:20:00Z');

    expect(chargeNow(ENERGY_SLOTS.slots, 1, now)).toBeNull();
  });

  it('has no answer for a gap in the window or a forecast too short for it', () => {
    const withGap: CleanShareSlot[] = [
      { from: '2026-12-09T14:00:00.000Z', to: '2026-12-09T14:30:00.000Z', cleanShare: 50 },
      { from: '2026-12-09T15:00:00.000Z', to: '2026-12-09T15:30:00.000Z', cleanShare: 50 },
    ];

    expect(chargeNow(withGap, 1, NOW)).toBeNull();
    expect(chargeNow(ENERGY_SLOTS.slots.slice(0, 3), 2, NOW)).toBeNull();
  });
});
