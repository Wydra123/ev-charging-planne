import { CLEAN_FUELS, FUELS, type DayMix, type Fuel } from '@ev/shared';

import { type GenerationSlot, slotCleanShare } from './generation-slot';
import type { UkDay } from './uk-day-ranges';

export interface DailyMixResult {
  days: DayMix[];
  cleanestDate: string | null;
}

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
    if (cleanShare !== null && (cleanest === null || cleanShare > cleanest.cleanShare)) {
      cleanest = { date, cleanShare };
    }
  }
  return cleanest?.date ?? null;
}
