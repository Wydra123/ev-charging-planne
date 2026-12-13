import { TZDate } from '@date-fns/tz';
import type { CleanShareSlot } from '@ev/shared';

import { UK_TIME_ZONE } from '../uk-zone';

const MIN_HEIGHT = 14 / 150;

export interface ForecastBar {
  from: string;
  cleanShare: number;
  height: number;
  intensity: number;
  inWindow: boolean;
}

export interface ForecastDay {
  from: string;
  to: string;
  bars: number;
  startsAtMidnight: boolean;
  endsAtMidnight: boolean;
}

export interface ForecastBars {
  scale: { min: number; max: number };
  bars: ForecastBar[];
  band: { left: number; width: number } | null;
  days: ForecastDay[];
}

export function forecastBars(
  slots: readonly CleanShareSlot[],
  window: { start: string; end: string } | undefined,
): ForecastBars {
  const shares = slots.map((slot) => slot.cleanShare);
  const min = shares.length === 0 ? 0 : Math.floor(Math.min(...shares));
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
