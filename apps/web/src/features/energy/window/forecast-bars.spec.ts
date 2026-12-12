import type { CleanShareSlot } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { ENERGY_SLOTS } from '@/test/energy-slots';

import { forecastBars } from './forecast-bars';

const HALF_HOUR_MS = 30 * 60 * 1000;

/** Contiguous half-hours from `from`, one per share. */
function slots(from: string, shares: number[]): CleanShareSlot[] {
  const start = Date.parse(from);
  return shares.map((cleanShare, index) => ({
    from: new Date(start + index * HALF_HOUR_MS).toISOString(),
    to: new Date(start + (index + 1) * HALF_HOUR_MS).toISOString(),
    cleanShare,
  }));
}

describe('forecastBars', () => {
  const THREE_HOURS = { start: '2026-12-10T03:00:00.000Z', end: '2026-12-10T06:00:00.000Z' };

  it('scales the bars between the lowest and the highest share, in whole percents', () => {
    const chart = forecastBars(slots('2026-12-09T14:00:00Z', [45.5, 63, 80.9]), undefined);

    expect(chart.scale).toEqual({ min: 45, max: 81 });
    const [low, middle, high] = chart.bars.map((bar) => bar.intensity);
    expect(low).toBeCloseTo(0.5 / 36);
    expect(middle).toBeCloseTo(0.5);
    expect(high).toBeCloseTo(35.9 / 36);
    expect(chart.bars[0]?.height).toBeCloseTo(14 / 150 + (0.5 / 36) * (136 / 150));
  });

  it('marks the half-hours of the window and places its band', () => {
    const chart = forecastBars(ENERGY_SLOTS.slots, THREE_HOURS);

    const marked = chart.bars.filter((bar) => bar.inWindow).map((bar) => bar.from);
    expect(marked).toEqual([
      '2026-12-10T03:00:00.000Z',
      '2026-12-10T03:30:00.000Z',
      '2026-12-10T04:00:00.000Z',
      '2026-12-10T04:30:00.000Z',
      '2026-12-10T05:00:00.000Z',
      '2026-12-10T05:30:00.000Z',
    ]);
    // 26 half-hours from 14:00 to 03:00, 6 in the window, 95 in all.
    expect(chart.band).toEqual({ left: 26 / 95, width: 6 / 95 });
  });

  it('has no band without a window or when the window is off the chart', () => {
    const later = { start: '2026-12-12T03:00:00.000Z', end: '2026-12-12T06:00:00.000Z' };

    expect(forecastBars(ENERGY_SLOTS.slots, undefined).band).toBeNull();
    expect(forecastBars(ENERGY_SLOTS.slots, later).band).toBeNull();
  });

  it('groups the bars by UK day, saying which days are whole', () => {
    expect(forecastBars(ENERGY_SLOTS.slots, undefined).days).toEqual([
      {
        from: '2026-12-09T14:00:00.000Z',
        to: '2026-12-10T00:00:00.000Z',
        bars: 20,
        startsAtMidnight: false,
        endsAtMidnight: true,
      },
      {
        from: '2026-12-10T00:00:00.000Z',
        to: '2026-12-11T00:00:00.000Z',
        bars: 48,
        startsAtMidnight: true,
        endsAtMidnight: true,
      },
      {
        from: '2026-12-11T00:00:00.000Z',
        to: '2026-12-11T13:30:00.000Z',
        bars: 27,
        startsAtMidnight: true,
        endsAtMidnight: false,
      },
    ]);
  });

  it('splits the days at UK midnight in summer time, not at UTC midnight', () => {
    // 23:00 UTC is midnight in London in June (BST, UTC+1).
    const days = forecastBars(slots('2026-06-10T22:00:00Z', [50, 50, 50, 50]), undefined).days;

    expect(days.map((day) => [day.from, day.bars])).toEqual([
      ['2026-06-10T22:00:00.000Z', 2],
      ['2026-06-10T23:00:00.000Z', 2],
    ]);
  });

  it('keeps a scale for a flat or an empty forecast', () => {
    expect(forecastBars(slots('2026-12-09T14:00:00Z', [60, 60]), undefined).scale).toEqual({
      min: 60,
      max: 61,
    });
    expect(forecastBars([], undefined)).toEqual({
      scale: { min: 0, max: 100 },
      bars: [],
      band: null,
      days: [],
    });
  });
});
