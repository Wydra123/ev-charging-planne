import { describe, expect, it } from 'vitest';

import { ENERGY_SLOTS } from '@/test/energy-slots';

import { windowShare } from './window-share';

const { slots } = ENERGY_SLOTS;

describe('windowShare', () => {
  it('averages the half-hours of the window in whole tenths', () => {
    // 77.7, 79.2, 80.5, 80.9, 78.5, 78.2: the design's 79.2%.
    expect(windowShare(slots, '2026-12-10T03:00:00.000Z', '2026-12-10T06:00:00.000Z')).toBeCloseTo(
      79.1667,
      4,
    );
  });

  it('takes instants however the API spells them', () => {
    expect(windowShare(slots, '2026-12-09T14:00:00Z', '2026-12-09T14:30:00Z')).toBe(53.8);
  });

  it('gives null for a window the forecast does not cover', () => {
    expect(windowShare(slots, '2026-12-09T13:00:00Z', '2026-12-09T15:00:00Z')).toBeNull();
    expect(windowShare(slots, '2026-12-11T13:00:00Z', '2026-12-11T15:00:00Z')).toBeNull();
    expect(windowShare([], '2026-12-10T03:00:00Z', '2026-12-10T06:00:00Z')).toBeNull();
  });

  it('gives null when the forecast has a gap in the window', () => {
    const gappy = slots.filter((slot) => slot.from !== '2026-12-10T04:00:00.000Z');

    expect(windowShare(gappy, '2026-12-10T03:00:00Z', '2026-12-10T06:00:00Z')).toBeNull();
  });
});
