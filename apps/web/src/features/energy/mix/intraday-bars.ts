import { TZDate } from '@date-fns/tz';
import type { DayMix, HalfHourShare } from '@ev/shared';

const UK_TIME_ZONE = 'Europe/London';
const HALF_HOUR_MS = 30 * 60 * 1000;

/** The shortest bar, as a part of the chart's height (10 of 104 px in the design). */
const MIN_HEIGHT = 10 / 104;

/** Hours of the UK day under the chart's axis. */
const TICK_HOURS = [0, 6, 12, 18, 24] as const;

/** The clean shares that the shortest and the tallest bar stand for. */
export interface ShareScale {
  min: number;
  max: number;
}

export type IntradayBar =
  | {
      kind: 'share';
      from: string;
      cleanShare: number;
      /** Height as a part of the chart's height, 0–1. */
      height: number;
      /** Place on the scale, 0–1: how far the colour goes from `heat-lo` to `heat-hi`. */
      intensity: number;
      /** The cleanest half-hour of the day. */
      best: boolean;
    }
  | { kind: 'missing'; from: string };

export interface IntradayChart {
  /** A bar per half-hour of the UK day (`slotsExpected` of them), in time order. */
  bars: IntradayBar[];
  /** The cleanest half-hour of the day, the earliest one on a tie; `null` without data. */
  best: HalfHourShare | null;
  /** Where `now` falls on the chart, 0–1; `null` when it is outside the day. */
  now: number | null;
  /** Labels of the axis with their places on the chart, 0–1. */
  ticks: { label: string; position: number }[];
  /**
   * When the forecast ends, if only the end of the day is missing („brak prognozy po 15:00”);
   * `null` for a full day, for a day without data and for gaps elsewhere in the day.
   */
  forecastEnd: string | null;
}

/**
 * The range of clean shares over the half-hours of all the days. Every day's bars use it, so the
 * same share has the same height and colour on each tab. Without any half-hour: 0–100.
 */
export function shareScale(days: readonly DayMix[]): ShareScale {
  const shares = days.flatMap((day) => day.slots.map((slot) => slot.cleanShare));
  return shares.length === 0
    ? { min: 0, max: 100 }
    : { min: Math.min(...shares), max: Math.max(...shares) };
}

/**
 * The day's half-hours as bars of the „W ciągu dnia” chart. A half-hour's place comes from its
 * start and the UK midnight of the day, so days of a clock change (46 or 50 half-hours) and the
 * axis labels line up with real UK hours.
 */
export function intradayChart(day: DayMix, scale: ShareScale, now: Date | number): IntradayChart {
  const start = ukTime(day.date, 0);
  const length = day.slotsExpected * HALF_HOUR_MS;
  const shares = halfHoursByIndex(day);

  let best: HalfHourShare | null = null;
  for (let index = 0; index < day.slotsExpected; index++) {
    const slot = shares.get(index);
    // Strictly greater: on a tie the earlier half-hour stays the best.
    if (slot && (best === null || slot.cleanShare > best.cleanShare)) {
      best = slot;
    }
  }

  const bars = Array.from({ length: day.slotsExpected }, (_, index): IntradayBar => {
    const slot = shares.get(index);
    if (!slot) {
      return { kind: 'missing', from: new Date(start + index * HALF_HOUR_MS).toISOString() };
    }
    const intensity = placeOnScale(slot.cleanShare, scale);
    return {
      kind: 'share',
      from: slot.from,
      cleanShare: slot.cleanShare,
      height: MIN_HEIGHT + intensity * (1 - MIN_HEIGHT),
      intensity,
      best: slot === best,
    };
  });

  const nowPosition = (new Date(now).getTime() - start) / length;
  return {
    bars,
    best,
    now: nowPosition >= 0 && nowPosition < 1 ? nowPosition : null,
    ticks: TICK_HOURS.map((hour) => ({
      label: `${String(hour).padStart(2, '0')}:00`,
      position: (ukTime(day.date, hour) - start) / length,
    })),
    forecastEnd: forecastEnd(day),
  };
}

/**
 * When the day's forecast ends, if only the end of the day is missing („prognoza do 15:00”);
 * `null` for a full day, for a day without data and for gaps elsewhere in the day.
 */
export function forecastEnd(day: DayMix): string | null {
  const indexes = [...halfHoursByIndex(day).keys()];
  const count = indexes.length;
  // Only the end is missing when the half-hours with data are exactly the first `count` ones.
  if (count === 0 || count === day.slotsExpected || Math.max(...indexes) !== count - 1) {
    return null;
  }
  return new Date(ukTime(day.date, 0) + count * HALF_HOUR_MS).toISOString();
}

/** The day's half-hours by their place in the UK day: 0 from midnight, 1 from 00:30… */
function halfHoursByIndex(day: DayMix): Map<number, HalfHourShare> {
  const start = ukTime(day.date, 0);
  const byIndex = new Map<number, HalfHourShare>();
  for (const slot of day.slots) {
    const index = Math.round((Date.parse(slot.from) - start) / HALF_HOUR_MS);
    if (index >= 0 && index < day.slotsExpected) {
      byIndex.set(index, slot);
    }
  }
  return byIndex;
}

/** The instant of a full hour of a UK calendar day; hour 24 is the next day's midnight. */
function ukTime(date: string, hour: number): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new TZDate(year, month - 1, day, hour, UK_TIME_ZONE).getTime();
}

function placeOnScale(share: number, { min, max }: ShareScale): number {
  // A scale without a range (every half-hour the same) draws every bar full.
  if (max <= min) {
    return 1;
  }
  return Math.min(1, Math.max(0, (share - min) / (max - min)));
}
