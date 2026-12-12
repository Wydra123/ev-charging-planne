import { describe, expect, it } from 'vitest';

import { type ForecastSlot, windowCleanShare } from './window-clean-share';

/** Half-hours from 03:00 UTC on 10 Dec 2026 with the given clean shares. */
function slotsFrom03(...shares: number[]): ForecastSlot[] {
  const start = Date.parse('2026-12-10T03:00:00Z');
  return shares.map((cleanShare, index) => ({
    from: new Date(start + index * 30 * 60 * 1000),
    to: new Date(start + (index + 1) * 30 * 60 * 1000),
    cleanShare,
  }));
}

const at = (time: string) => new Date(`2026-12-10T${time}:00Z`);

describe('windowCleanShare', () => {
  it('averages the half-hours of the window', () => {
    expect(windowCleanShare(slotsFrom03(50, 60, 70, 80, 90), at('03:30'), at('05:00'))).toBe(70);
  });

  it('knows nothing when the forecast misses part of the window', () => {
    expect(windowCleanShare(slotsFrom03(50, 60), at('03:00'), at('04:30'))).toBeUndefined();
    expect(windowCleanShare(slotsFrom03(50, 60), at('02:30'), at('03:30'))).toBeUndefined();
  });
});
