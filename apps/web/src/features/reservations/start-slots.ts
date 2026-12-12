import { TZDate } from '@date-fns/tz';

import { UK_TIME_ZONE, ukZoneName } from '@/features/energy/uk-zone';

const HALF_HOUR_MS = 30 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** How far ahead a reservation may start (D-21); the API counts it as 30 × 24 h from now. */
export const MAX_DAYS_AHEAD = 30;

/** A start the form offers: one per half-hour of a UK day. */
export interface StartSlot {
  /** The instant, ISO 8601 UTC, as the API takes it. */
  start: string;
  /**
   * The UK clock at the start, e.g. „14:30”. On the night the clocks go back, the repeated hour
   * also names its zone („01:00 BST”, then „01:00 GMT”), so the two are told apart.
   */
  label: string;
  /** False when the API would refuse it: a start in the past or more than 30 days ahead (D-21). */
  available: boolean;
}

/** The first and the last UK day with a start the API would take. */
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

/** The UK calendar day of an instant, `YYYY-MM-DD`. */
export function ukDate(instant: Date | number | string): string {
  const date = new TZDate(new Date(instant).getTime(), UK_TIME_ZONE);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The UK midnight that starts the day `days` after `date`, as epoch milliseconds. */
export function ukMidnight(date: string, days = 0): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new TZDate(year, month - 1, day + days, UK_TIME_ZONE).getTime();
}

/** The latest start the API takes: 30 × 24 h after `now`, inclusive (D-133). */
export function latestStart(now: number): number {
  return now + MAX_DAYS_AHEAD * DAY_MS;
}

/**
 * The UK days the calendar lets the visitor pick: from the day of the next half-hour (late in the
 * evening that is already tomorrow) to the day of the latest start the API takes. Half-hours of the
 * UK clock fall on UTC half-hours, because UK offsets are whole hours.
 */
export function bookableDays(now: number): BookableDays {
  const nextStart = Math.ceil(now / HALF_HOUR_MS) * HALF_HOUR_MS;
  const lastStart = Math.floor(latestStart(now) / HALF_HOUR_MS) * HALF_HOUR_MS;
  return { first: ukDate(nextStart), last: ukDate(lastStart) };
}

/**
 * Every half-hour of the UK day `date` as a start of a reservation, from midnight to midnight: 48
 * of them, 46 or 50 on the days the clocks change. The form only repeats the API's rules here for
 * convenience; the API checks them again (D-21).
 */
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

/** When a reservation of `hours` that starts at `start` ends (D-21: end = start + hours). */
export function endOf(start: string, hours: number): string {
  return new Date(Date.parse(start) + hours * HOUR_MS).toISOString();
}
