import { CLEAN_FUELS, FUELS, type DayMix, type Fuel } from '@ev/shared';

import { type GenerationSlot, slotCleanShare } from './generation-slot';
import type { UkDay } from './uk-day-ranges';

export interface DailyMixResult {
  /** One entry per requested day, in the same order. */
  days: DayMix[];
  /** Date of the day with the highest clean share; `null` when no day has data (D-13). */
  cleanestDate: string | null;
}

/**
 * Averages the generation mix for each UK day (D-12, D-13).
 *
 * A slot belongs to the day whose `[start, end)` contains its `from`. Each fuel's share is the
 * arithmetic mean over the slots the day actually has, and `cleanShare` is the sum of the clean
 * fuels' means, not normalized to 100. A day without slots gets empty `fuels` and `cleanShare: null`.
 * `slots` lists the clean share of each half-hour the day has, in the order of the input (D-169).
 * The cleanest day is chosen among days with data, incomplete ones included; on a tie the earlier
 * day wins. Values are not rounded here (rounding happens when serializing, D-30).
 *
 * @param slots slots after `normalizeSlots` (sorted, no duplicates); slots outside every day are ignored.
 * @param days days from `ukDayRanges`.
 */
export function dailyMix(slots: readonly GenerationSlot[], days: readonly UkDay[]): DailyMixResult {
  const mixes = days.map((day) => mixForDay(slots, day));
  return { days: mixes, cleanestDate: findCleanestDate(mixes) };
}

function mixForDay(slots: readonly GenerationSlot[], day: UkDay): DayMix {
  const start = day.start.getTime();
  const end = day.end.getTime();
  const daySlots = slots.filter((slot) => {
    const from = slot.from.getTime();
    return from >= start && from < end;
  });
  const slotsAvailable = daySlots.length;
  const coverage = {
    slotsAvailable,
    slotsExpected: day.slotsExpected,
    isComplete: slotsAvailable === day.slotsExpected,
  };

  if (slotsAvailable === 0) {
    return { date: day.date, fuels: {}, cleanShare: null, ...coverage, slots: [] };
  }

  const average = (fuel: Fuel) =>
    daySlots.reduce((sum, slot) => sum + slot.fuels[fuel], 0) / slotsAvailable;

  return {
    date: day.date,
    fuels: Object.fromEntries(FUELS.map((fuel) => [fuel, average(fuel)])),
    cleanShare: CLEAN_FUELS.reduce((sum, fuel) => sum + average(fuel), 0),
    ...coverage,
    slots: daySlots.map((slot) => ({
      from: slot.from.toISOString(),
      cleanShare: slotCleanShare(slot),
    })),
  };
}

function findCleanestDate(mixes: readonly DayMix[]): string | null {
  let cleanest: { date: string; cleanShare: number } | null = null;
  for (const { date, cleanShare } of mixes) {
    // Strictly greater, so the earlier day wins a tie.
    if (cleanShare !== null && (cleanest === null || cleanShare > cleanest.cleanShare)) {
      cleanest = { date, cleanShare };
    }
  }
  return cleanest?.date ?? null;
}
