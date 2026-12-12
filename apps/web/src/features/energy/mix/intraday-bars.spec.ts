import type { DayMix, HalfHourShare } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { MIX } from '@/test/energy-mix';

import { intradayChart, type IntradayBar, shareScale } from './intraday-bars';

const [TODAY, TOMORROW, DAY_AFTER] = MIX.days as [DayMix, DayMix, DayMix];
const SCALE = shareScale(MIX.days);
const HALF_HOUR_MS = 30 * 60 * 1000;
const MIN_HEIGHT = 10 / 104;
// The moment of the design: 13:40 in the UK (GMT) on the first day of the fixture.
const DESIGN_NOW = new Date('2026-12-09T13:40:00Z');

/** A day of `slotsExpected` half-hours starting at `start`, with data where `shares` has a value. */
function syntheticDay(
  date: string,
  start: string,
  slotsExpected: number,
  shares: Record<number, number>,
): DayMix {
  const slots: HalfHourShare[] = Object.entries(shares).map(([index, cleanShare]) => ({
    from: new Date(Date.parse(start) + Number(index) * HALF_HOUR_MS).toISOString(),
    cleanShare,
  }));
  return {
    date,
    fuels: {},
    cleanShare: slots.length === 0 ? null : 50,
    slotsAvailable: slots.length,
    slotsExpected,
    isComplete: slots.length === slotsExpected,
    slots,
  };
}

function shareBar(bar: IntradayBar | undefined) {
  if (bar?.kind !== 'share') {
    throw new Error(`Expected a bar with data, got ${JSON.stringify(bar)}`);
  }
  return bar;
}

describe('shareScale', () => {
  it('spans the half-hours of all three days', () => {
    expect(SCALE).toEqual({ min: 44.6, max: 80.9 });
  });

  it('falls back to the full range when no day has data', () => {
    expect(shareScale([syntheticDay('2026-12-09', '2026-12-09T00:00:00Z', 48, {})])).toEqual({
      min: 0,
      max: 100,
    });
  });
});

describe('intradayChart', () => {
  it('finds the cleanest half-hour of the fixture day', () => {
    const chart = intradayChart(TODAY, SCALE, DESIGN_NOW);

    expect(chart.best).toEqual({ from: '2026-12-09T04:30:00.000Z', cleanShare: 79.9 });
    expect(chart.bars).toHaveLength(48);
    expect(chart.bars.filter((bar) => bar.kind === 'share' && bar.best)).toEqual([
      expect.objectContaining({ from: '2026-12-09T04:30:00.000Z' }),
    ]);
  });

  it('draws the extremes of the scale as the tallest and the shortest bar', () => {
    const cleanest = shareBar(intradayChart(TOMORROW, SCALE, DESIGN_NOW).bars[9]);
    const dirtiest = shareBar(intradayChart(DAY_AFTER, SCALE, DESIGN_NOW).bars[29]);

    expect(cleanest).toMatchObject({ cleanShare: 80.9, intensity: 1, height: 1 });
    expect(dirtiest).toMatchObject({ cleanShare: 44.6, intensity: 0 });
    expect(dirtiest.height).toBeCloseTo(MIN_HEIGHT);
  });

  it('puts a share halfway up the scale halfway between the shortest and the tallest bar', () => {
    const day = syntheticDay('2026-12-09', '2026-12-09T00:00:00Z', 48, { 0: 60 });

    const bar = shareBar(intradayChart(day, { min: 40, max: 80 }, DESIGN_NOW).bars[0]);

    expect(bar.intensity).toBeCloseTo(0.5);
    expect(bar.height).toBeCloseTo(MIN_HEIGHT + 0.5 * (1 - MIN_HEIGHT));
  });

  it('draws every bar full when all half-hours have the same share', () => {
    const day = syntheticDay('2026-12-09', '2026-12-09T00:00:00Z', 48, { 0: 60, 1: 60 });

    const chart = intradayChart(day, shareScale([day]), DESIGN_NOW);

    expect(shareBar(chart.bars[0])).toMatchObject({ intensity: 1, height: 1 });
  });

  it('marks the half-hours the forecast does not reach and says when it ends', () => {
    const chart = intradayChart(DAY_AFTER, SCALE, DESIGN_NOW);

    expect(chart.bars).toHaveLength(48);
    expect(chart.bars.slice(0, 30).every((bar) => bar.kind === 'share')).toBe(true);
    expect(chart.bars.slice(30).every((bar) => bar.kind === 'missing')).toBe(true);
    expect(chart.bars[30]).toEqual({ kind: 'missing', from: '2026-12-11T15:00:00.000Z' });
    expect(chart.forecastEnd).toBe('2026-12-11T15:00:00.000Z');
  });

  it('says nothing about the end of the forecast for a full day', () => {
    expect(intradayChart(TODAY, SCALE, DESIGN_NOW).forecastEnd).toBeNull();
  });

  it('leaves a gap in the middle of the day as a missing bar, without an end of the forecast', () => {
    const day = syntheticDay('2026-12-09', '2026-12-09T00:00:00Z', 4, { 0: 50, 2: 60, 3: 55 });

    const chart = intradayChart(day, SCALE, DESIGN_NOW);

    expect(chart.bars.map((bar) => bar.kind)).toEqual(['share', 'missing', 'share', 'share']);
    expect(chart.forecastEnd).toBeNull();
  });

  it('gives no end of the forecast when the start of the day is missing too', () => {
    const day = syntheticDay('2026-12-09', '2026-12-09T00:00:00Z', 4, { 1: 50, 2: 60 });

    expect(intradayChart(day, SCALE, DESIGN_NOW).forecastEnd).toBeNull();
  });

  it('picks the earlier half-hour when two are equally clean', () => {
    const day = syntheticDay('2026-12-09', '2026-12-09T00:00:00Z', 48, { 3: 70, 7: 75, 20: 75 });

    const chart = intradayChart(day, SCALE, DESIGN_NOW);

    expect(chart.best?.from).toBe('2026-12-09T03:30:00.000Z');
    expect(shareBar(chart.bars[7]).best).toBe(true);
    expect(shareBar(chart.bars[20]).best).toBe(false);
  });

  it('has only missing bars and no cleanest half-hour for a day without data', () => {
    const day = syntheticDay('2026-12-11', '2026-12-11T00:00:00Z', 48, {});

    const chart = intradayChart(day, SCALE, DESIGN_NOW);

    expect(chart.bars.every((bar) => bar.kind === 'missing')).toBe(true);
    expect(chart.best).toBeNull();
    expect(chart.forecastEnd).toBeNull();
  });

  describe('the now marker', () => {
    it('stands at the current time on the day it falls in', () => {
      expect(intradayChart(TODAY, SCALE, DESIGN_NOW).now).toBeCloseTo(27.333 / 48, 4);
    });

    it('stands at the very start at UK midnight', () => {
      expect(intradayChart(TODAY, SCALE, new Date('2026-12-09T00:00:00Z')).now).toBe(0);
    });

    it('is left out on other days', () => {
      expect(intradayChart(TOMORROW, SCALE, DESIGN_NOW).now).toBeNull();
      expect(intradayChart(TODAY, SCALE, new Date('2026-12-08T23:59:00Z')).now).toBeNull();
      // Midnight ending the day belongs to the next one.
      expect(intradayChart(TODAY, SCALE, new Date('2026-12-10T00:00:00Z')).now).toBeNull();
    });
  });

  describe('the axis', () => {
    it('divides an ordinary day into quarters', () => {
      expect(intradayChart(TODAY, SCALE, DESIGN_NOW).ticks).toEqual([
        { label: '00:00', position: 0 },
        { label: '06:00', position: 0.25 },
        { label: '12:00', position: 0.5 },
        { label: '18:00', position: 0.75 },
        { label: '24:00', position: 1 },
      ]);
    });

    it('follows UK hours on the day the clocks go forward (46 half-hours)', () => {
      // 06:00 BST is 05:00 UTC, the 11th half-hour after midnight GMT.
      const day = syntheticDay('2027-03-28', '2027-03-28T00:00:00Z', 46, { 10: 70 });

      const chart = intradayChart(day, SCALE, DESIGN_NOW);

      expect(chart.bars).toHaveLength(46);
      expect(shareBar(chart.bars[10]).from).toBe('2027-03-28T05:00:00.000Z');
      expect(chart.ticks.map(({ position }) => position)).toEqual([
        0,
        10 / 46,
        22 / 46,
        34 / 46,
        1,
      ]);
    });

    it('follows UK hours on the day the clocks go back (50 half-hours)', () => {
      // The day starts at midnight BST, 23:00 UTC the day before; 06:00 GMT is 7 hours later.
      const day = syntheticDay('2026-10-25', '2026-10-24T23:00:00Z', 50, { 0: 70 });

      const chart = intradayChart(day, SCALE, DESIGN_NOW);

      expect(chart.bars).toHaveLength(50);
      expect(shareBar(chart.bars[0]).from).toBe('2026-10-24T23:00:00.000Z');
      expect(chart.bars[49]).toEqual({ kind: 'missing', from: '2026-10-25T23:30:00.000Z' });
      expect(chart.ticks.map(({ position }) => position)).toEqual([
        0,
        14 / 50,
        26 / 50,
        38 / 50,
        1,
      ]);
    });
  });
});
