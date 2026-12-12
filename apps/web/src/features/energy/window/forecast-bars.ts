import { TZDate } from '@date-fns/tz';
import type { CleanShareSlot } from '@ev/shared';

import { UK_TIME_ZONE } from '../uk-zone';

/** The shortest bar, as a part of the bars' height (14 of 150 px in the design). */
const MIN_HEIGHT = 14 / 150;

export interface ForecastBar {
  from: string;
  cleanShare: number;
  /** Height as a part of the bars' height, 0–1. */
  height: number;
  /** Place on the scale, 0–1: how far the colour goes from `heat-lo` to `heat-hi`. */
  intensity: number;
  /** Part of the highlighted charging window. */
  inWindow: boolean;
}

/** The half-hours of one UK day, for the labels under the chart. */
export interface ForecastDay {
  /** Start of the day's first half-hour. */
  from: string;
  /** End of the day's last half-hour. */
  to: string;
  /** How many bars the day has, so its label is as wide as they are. */
  bars: number;
  /** The first half-hour starts at UK midnight. */
  startsAtMidnight: boolean;
  /** The last half-hour ends at the next UK midnight. */
  endsAtMidnight: boolean;
}

export interface ForecastBars {
  /** Whole percents the shortest and the tallest bar stand for (the legend's ends). */
  scale: { min: number; max: number };
  bars: ForecastBar[];
  /** Where the window's band is, as parts of the chart's width; `null` without a window on it. */
  band: { left: number; width: number } | null;
  days: ForecastDay[];
}

/**
 * The bars of „Czysta energia w kolejnych 48 h” (D-183): one per half-hour of the forecast, in
 * order, scaled between the lowest and the highest share (rounded out to whole percents), with
 * the half-hours of `window` marked and grouped by UK day for the labels below.
 */
export function forecastBars(
  slots: readonly CleanShareSlot[],
  window: { start: string; end: string } | undefined,
): ForecastBars {
  const shares = slots.map((slot) => slot.cleanShare);
  const min = shares.length === 0 ? 0 : Math.floor(Math.min(...shares));
  // At least one percent apart, so a flat forecast still has a scale to divide by.
  const max = shares.length === 0 ? 100 : Math.max(Math.ceil(Math.max(...shares)), min + 1);

  const windowStart = window ? Date.parse(window.start) : Number.NaN;
  const windowEnd = window ? Date.parse(window.end) : Number.NaN;
  const bars = slots.map((slot): ForecastBar => {
    const intensity = (slot.cleanShare - min) / (max - min);
    return {
      from: slot.from,
      cleanShare: slot.cleanShare,
      height: MIN_HEIGHT + intensity * (1 - MIN_HEIGHT),
      intensity,
      inWindow: Date.parse(slot.from) >= windowStart && Date.parse(slot.to) <= windowEnd,
    };
  });

  const first = bars.findIndex((bar) => bar.inWindow);
  const inWindow = bars.filter((bar) => bar.inWindow).length;
  return {
    scale: { min, max },
    bars,
    band: first === -1 ? null : { left: first / bars.length, width: inWindow / bars.length },
    days: daysOf(slots),
  };
}

function daysOf(slots: readonly CleanShareSlot[]): ForecastDay[] {
  const days: (ForecastDay & { date: string })[] = [];
  for (const slot of slots) {
    const date = ukDay(slot.from);
    const day = days.at(-1);
    if (day?.date === date) {
      day.to = slot.to;
      day.bars += 1;
      day.endsAtMidnight = isUkMidnight(slot.to);
    } else {
      days.push({
        date,
        from: slot.from,
        to: slot.to,
        bars: 1,
        startsAtMidnight: isUkMidnight(slot.from),
        endsAtMidnight: isUkMidnight(slot.to),
      });
    }
  }
  return days.map(({ date: _date, ...day }) => day);
}

function ukDay(instant: string): string {
  const date = new TZDate(Date.parse(instant), UK_TIME_ZONE);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function isUkMidnight(instant: string): boolean {
  const date = new TZDate(Date.parse(instant), UK_TIME_ZONE);
  return date.getHours() === 0 && date.getMinutes() === 0;
}
