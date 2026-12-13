import { TZDate } from '@date-fns/tz';
import type { DayMix, HalfHourShare } from '@ev/shared';

const UK_TIME_ZONE = 'Europe/London';
const HALF_HOUR_MS = 30 * 60 * 1000;

const MIN_HEIGHT = 10 / 104;

const TICK_HOURS = [0, 6, 12, 18, 24] as const;

export interface ShareScale {
  min: number;
  max: number;
}

export type IntradayBar =
  | {
      kind: 'share';
      from: string;
      cleanShare: number;
      height: number;
      intensity: number;
      best: boolean;
    }
  | { kind: 'missing'; from: string };

export interface IntradayChart {
  bars: IntradayBar[];
  best: HalfHourShare | null;
  now: number | null;
  ticks: { label: string; position: number }[];
  forecastEnd: string | null;
}

export function shareScale(days: readonly DayMix[]): ShareScale {
  const shares = days.flatMap((day) => day.slots.map((slot) => slot.cleanShare));
  return shares.length === 0
    ? { min: 0, max: 100 }
    : { min: Math.min(...shares), max: Math.max(...shares) };
}

export function intradayChart(day: DayMix, scale: ShareScale, now: Date | number): IntradayChart {
  const start = ukTime(day.date, 0);
  const length = day.slotsExpected * HALF_HOUR_MS;
  const shares = halfHoursByIndex(day);

  let best: HalfHourShare | null = null;
  for (let index = 0; index < day.slotsExpected; index++) {
    const slot = shares.get(index);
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

export function forecastEnd(day: DayMix): string | null {
  const indexes = [...halfHoursByIndex(day).keys()];
  const count = indexes.length;
  if (count === 0 || count === day.slotsExpected || Math.max(...indexes) !== count - 1) {
    return null;
  }
  return new Date(ukTime(day.date, 0) + count * HALF_HOUR_MS).toISOString();
}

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

function ukTime(date: string, hour: number): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new TZDate(year, month - 1, day, hour, UK_TIME_ZONE).getTime();
}

function placeOnScale(share: number, { min, max }: ShareScale): number {
  if (max <= min) {
    return 1;
  }
  return Math.min(1, Math.max(0, (share - min) / (max - min)));
}
