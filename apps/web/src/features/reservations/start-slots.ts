import { TZDate } from '@date-fns/tz';

import { UK_TIME_ZONE, ukZoneName } from '@/features/energy/uk-zone';

const HALF_HOUR_MS = 30 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const MAX_DAYS_AHEAD = 30;

export interface StartSlot {
  start: string;
  label: string;
  available: boolean;
}

export interface BookableDays {
  first: string;
  last: string;
}

const ukClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: UK_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const pad = (value: number) => String(value).padStart(2, '0');

export function ukDate(instant: Date | number | string): string {
  const date = new TZDate(new Date(instant).getTime(), UK_TIME_ZONE);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function ukMidnight(date: string, days = 0): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new TZDate(year, month - 1, day + days, UK_TIME_ZONE).getTime();
}

export function latestStart(now: number): number {
  return now + MAX_DAYS_AHEAD * DAY_MS;
}

export function bookableDays(now: number): BookableDays {
  const nextStart = Math.ceil(now / HALF_HOUR_MS) * HALF_HOUR_MS;
  const lastStart = Math.floor(latestStart(now) / HALF_HOUR_MS) * HALF_HOUR_MS;
  return { first: ukDate(nextStart), last: ukDate(lastStart) };
}

export function startSlots(date: string, now: number): StartSlot[] {
  const end = ukMidnight(date, 1);
  const latest = latestStart(now);
  const slots: StartSlot[] = [];
  for (let start = ukMidnight(date); start < end; start += HALF_HOUR_MS) {
    slots.push({
      start: new Date(start).toISOString(),
      label: ukClock.format(start),
      available: start >= now && start <= latest,
    });
  }

  const counts = new Map<string, number>();
  for (const { label } of slots) {
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return slots.map((slot) =>
    (counts.get(slot.label) ?? 0) > 1
      ? { ...slot, label: `${slot.label} ${ukZoneName(slot.start)}` }
      : slot,
  );
}

export function endOf(start: string, hours: number): string {
  return new Date(Date.parse(start) + hours * HOUR_MS).toISOString();
}
