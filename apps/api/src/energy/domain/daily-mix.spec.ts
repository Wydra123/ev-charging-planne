import type { Fuel } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { loadGenerationFixture } from '../../../test/fixtures/generation-fixture';
import { dailyMix } from './daily-mix';
import type { GenerationSlot } from './generation-slot';
import { normalizeSlots } from './normalize-slots';
import { ukDayRanges } from './uk-day-ranges';

const HALF_HOUR_MS = 30 * 60 * 1000;
const NOW = new Date('2026-12-09T13:40:00Z');
/** 2026-12-09, 2026-12-10 and 2026-12-11; winter time, so UK days equal UTC days (48 slots each). */
const DAYS = ukDayRanges(NOW);

const NO_FUELS: Record<Fuel, number> = {
  biomass: 0,
  coal: 0,
  imports: 0,
  gas: 0,
  nuclear: 0,
  other: 0,
  hydro: 0,
  solar: 0,
  wind: 0,
};

/** Half-hour slot starting at `from`; fuels not given are 0. */
function slot(from: string, fuels: Partial<Record<Fuel, number>>): GenerationSlot {
  const start = new Date(from);
  return {
    from: start,
    to: new Date(start.getTime() + HALF_HOUR_MS),
    fuels: { ...NO_FUELS, ...fuels },
  };
}

describe('dailyMix', () => {
  describe('with the 2026-12-09 fixture (oracle in README.md, section Testy)', () => {
    const range = {
      start: new Date('2026-12-09T00:00:00Z'),
      end: new Date('2026-12-12T00:00:00Z'),
    };
    const result = dailyMix(normalizeSlots(loadGenerationFixture(), range), DAYS);

    it.each([
      { date: '2026-12-09', slots: 48, complete: true, clean: 59.39, wind: 40.35, gas: 38.18 },
      { date: '2026-12-10', slots: 48, complete: true, clean: 66.7, wind: 50.71, gas: 30.03 },
      { date: '2026-12-11', slots: 30, complete: false, clean: 56.29, wind: 36.16, gas: 40.51 },
    ])('averages $date: clean $clean%, wind $wind%, gas $gas%', (expected) => {
      const day = result.days.find((d) => d.date === expected.date);

      expect(day?.slotsAvailable).toBe(expected.slots);
      expect(day?.slotsExpected).toBe(48);
      expect(day?.isComplete).toBe(expected.complete);
      expect(day?.cleanShare).toBeCloseTo(expected.clean, 1);
      expect(day?.fuels.wind).toBeCloseTo(expected.wind, 1);
      expect(day?.fuels.gas).toBeCloseTo(expected.gas, 1);
    });

    // Clean shares of single half-hours, summed from the fixture by hand (also the curves of the design).
    it.each([
      {
        date: '2026-12-09',
        first: [74.3, 74.9, 75.8],
        cleanestAt: '2026-12-09T04:30:00.000Z',
        max: 79.9,
      },
      {
        date: '2026-12-10',
        first: [64.7, 67.2, 68.4],
        cleanestAt: '2026-12-10T04:30:00.000Z',
        max: 80.9,
      },
      {
        date: '2026-12-11',
        first: [65.4, 65.5, 65.4],
        cleanestAt: '2026-12-11T05:30:00.000Z',
        max: 67.5,
      },
    ])('lists the half-hours of $date, the cleanest at $cleanestAt', (expected) => {
      const slots = result.days.find((d) => d.date === expected.date)?.slots ?? [];
      const cleanest = slots.reduce((best, slot) =>
        slot.cleanShare > best.cleanShare ? slot : best,
      );

      // Unrounded sums of floats, compared to one decimal like the fixture.
      expect(slots.slice(0, 3).map((slot) => Math.round(slot.cleanShare * 10) / 10)).toEqual(
        expected.first,
      );
      expect(cleanest.from).toBe(expected.cleanestAt);
      expect(cleanest.cleanShare).toBeCloseTo(expected.max, 1);
    });

    it('lists one half-hour per slot of the day, in time order', () => {
      const [today, , dayAfter] = result.days;

      expect(today?.slots).toHaveLength(48);
      expect(today?.slots[0]?.from).toBe('2026-12-09T00:00:00.000Z');
      expect(today?.slots.at(-1)?.from).toBe('2026-12-09T23:30:00.000Z');
      // The forecast of the day after ends at 15:00.
      expect(dayAfter?.slots).toHaveLength(30);
      expect(dayAfter?.slots.at(-1)?.from).toBe('2026-12-11T14:30:00.000Z');
    });

    it('returns the days in order and picks 2026-12-10 as the cleanest', () => {
      expect(result.days.map((day) => day.date)).toEqual([
        '2026-12-09',
        '2026-12-10',
        '2026-12-11',
      ]);
      expect(result.cleanestDate).toBe('2026-12-10');
    });
  });

  it('averages each fuel over the slots of the day', () => {
    const { days } = dailyMix(
      [
        slot('2026-12-09T00:00:00Z', { wind: 40, gas: 60 }),
        slot('2026-12-09T00:30:00Z', { wind: 60, gas: 40 }),
      ],
      DAYS,
    );

    expect(days[0]?.fuels).toEqual({ ...NO_FUELS, wind: 50, gas: 50 });
    expect(days[0]?.slotsAvailable).toBe(2);
    expect(days[0]?.isComplete).toBe(false);
  });

  it('sums only biomass, nuclear, hydro, wind and solar into the clean share', () => {
    const { days } = dailyMix(
      [
        slot('2026-12-09T12:00:00Z', {
          biomass: 5,
          nuclear: 10,
          hydro: 2,
          wind: 30,
          solar: 3,
          gas: 40,
          coal: 4,
          imports: 5,
          other: 1,
        }),
      ],
      DAYS,
    );

    expect(days[0]?.cleanShare).toBe(50);
    expect(days[0]?.slots).toEqual([{ from: '2026-12-09T12:00:00.000Z', cleanShare: 50 }]);
  });

  it('leaves out the half-hours without data instead of filling them', () => {
    const { days } = dailyMix(
      [slot('2026-12-09T03:00:00Z', { wind: 60 }), slot('2026-12-09T04:00:00Z', { wind: 70 })],
      DAYS,
    );

    expect(days[0]?.slots).toEqual([
      { from: '2026-12-09T03:00:00.000Z', cleanShare: 60 },
      { from: '2026-12-09T04:00:00.000Z', cleanShare: 70 },
    ]);
  });

  it('reports a day without slots as empty, with a null clean share', () => {
    const { days } = dailyMix([slot('2026-12-09T12:00:00Z', { wind: 50 })], DAYS);

    expect(days[1]).toEqual({
      date: '2026-12-10',
      fuels: {},
      cleanShare: null,
      slotsAvailable: 0,
      slotsExpected: 48,
      isComplete: false,
      slots: [],
    });
  });

  it('picks the earlier day when two days are equally clean', () => {
    const { cleanestDate } = dailyMix(
      [slot('2026-12-10T12:00:00Z', { wind: 70 }), slot('2026-12-11T12:00:00Z', { wind: 70 })],
      DAYS,
    );

    expect(cleanestDate).toBe('2026-12-10');
  });

  it('can pick an incomplete day as the cleanest', () => {
    const fullDay = Array.from({ length: 48 }, (_, i) =>
      slot(new Date(Date.UTC(2026, 11, 9) + i * HALF_HOUR_MS).toISOString(), { wind: 40 }),
    );
    const { days, cleanestDate } = dailyMix(
      [...fullDay, slot('2026-12-10T12:00:00Z', { wind: 80 })],
      DAYS,
    );

    expect(days[0]?.isComplete).toBe(true);
    expect(days[1]?.isComplete).toBe(false);
    expect(cleanestDate).toBe('2026-12-10');
  });

  it('returns no cleanest day when no day has data', () => {
    const { days, cleanestDate } = dailyMix([], DAYS);

    expect(days.map((day) => day.cleanShare)).toEqual([null, null, null]);
    expect(cleanestDate).toBeNull();
  });

  it('ignores slots outside the three days', () => {
    const { days, cleanestDate } = dailyMix(
      [slot('2026-12-08T23:30:00Z', { wind: 90 }), slot('2026-12-12T00:00:00Z', { wind: 90 })],
      DAYS,
    );

    expect(days.map((day) => day.slotsAvailable)).toEqual([0, 0, 0]);
    expect(cleanestDate).toBeNull();
  });
});
