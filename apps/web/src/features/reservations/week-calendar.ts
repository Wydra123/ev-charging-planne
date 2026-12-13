import { TZDate } from '@date-fns/tz';
import type { Booking } from '@ev/shared';

import { UK_TIME_ZONE } from '@/features/energy/uk-zone';

import { addDays, addMonths } from './calendar-month';
import { bookableDays, latestStart, ukDate, ukMidnight } from './start-slots';

const DAY_MINUTES = 24 * 60;
const HOUR_MS = 60 * 60 * 1000;

/** Rows of a day in the calendar: one per hour of the UK clock. */
export const CALENDAR_HOURS = 24;

/** An interval `[start, end)` of instants, ISO 8601 UTC. */
export interface Interval {
  start: string;
  end: string;
}

/** A reservation, or the term picked in the form, as drawn in one day's column. */
export interface CalendarBlock extends Interval {
  kind: 'mine' | 'busy' | 'selected';
  /** Where the block starts and how tall it is, as parts of the column's height (0–1). */
  top: number;
  height: number;
  /** Only a picked term may be true: it overlaps a reservation, so the API would refuse it. */
  conflict: boolean;
}

/** An hour of a day's column, which a click turns into the form's start. */
export interface CalendarCell {
  hour: number;
  /** When the hour starts; `null` for the hour the clocks skip in March. */
  start: string | null;
  /** Whether a reservation can start then: ahead, within 30 days, outside every reservation. */
  open: boolean;
}

export interface CalendarDay {
  /** The UK day, `YYYY-MM-DD`. */
  date: string;
  blocks: CalendarBlock[];
  /** The part of the day, from the top, that cannot be booked any more (0–1). */
  unavailable: number;
  cells: CalendarCell[];
}

/** The Monday of the week of `date` (`YYYY-MM-DD`); weeks start on Monday, as in the UK. */
export function mondayOf(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

/**
 * The week of `monday` from its UK midnight to the next Monday's, as the window of
 * `GET /api/chargers/:id/bookings` (D-138).
 */
export function weekRange(monday: string): Interval {
  return {
    start: new Date(ukMidnight(monday)).toISOString(),
    end: new Date(ukMidnight(monday, 7)).toISOString(),
  };
}

/**
 * The month `YYYY-MM` from its UK midnight to the next month's: at most 31 days, so one request of
 * `GET /api/chargers/:id/bookings` covers it (D-138).
 */
export function monthRange(month: string): Interval {
  return {
    start: new Date(ukMidnight(`${month}-01`)).toISOString(),
    end: new Date(ukMidnight(`${addMonths(month, 1)}-01`)).toISOString(),
  };
}

/**
 * The UK days on which the charger has reservations: `mine` when one of them is the visitor's
 * own, else `busy`. A reservation over midnight counts on both days.
 */
export function bookedDays(bookings: readonly Booking[]): Map<string, 'mine' | 'busy'> {
  const days = new Map<string, 'mine' | 'busy'>();
  for (const booking of bookings) {
    const last = ukDate(Date.parse(booking.end) - 1);
    for (let day = ukDate(booking.start); day <= last; day = addDays(day, 1)) {
      if (booking.mine) {
        days.set(day, 'mine');
      } else if (!days.has(day)) {
        days.set(day, 'busy');
      }
    }
  }
  return days;
}

/** Minutes since midnight on the UK clock. */
function clockMinutes(instant: number): number {
  const time = new TZDate(instant, UK_TIME_ZONE);
  return time.getHours() * 60 + time.getMinutes();
}

/**
 * Where `[start, end)` falls in the column of `date`, cut to the day; `null` when it misses it.
 * Places follow the UK clock, so they line up with the hour labels; on the night the clocks go
 * back the repeated hour is drawn once.
 */
function placeInDay(date: string, start: number, end: number) {
  const dayStart = ukMidnight(date);
  const dayEnd = ukMidnight(date, 1);
  const from = Math.max(start, dayStart);
  const to = Math.min(end, dayEnd);
  if (from >= to) {
    return null;
  }
  // Whole minutes until the last step, so the same hours always give the same fractions.
  const top = from === dayStart ? 0 : clockMinutes(from);
  const bottom = to === dayEnd ? DAY_MINUTES : clockMinutes(to);
  return { top: top / DAY_MINUTES, height: Math.max(bottom - top, 0) / DAY_MINUTES };
}

/**
 * When the hour `hour` of the UK day `date` starts; `null` for the hour the clocks skip in March.
 * A day of 24 hours counts from its midnight; only the two days a year of 23 or 25 hours ask the
 * time zone hour by hour, which is slow enough to matter in a calendar of 168 hours.
 */
function hourStart(date: string, hour: number): number | null {
  const midnight = ukMidnight(date);
  if (ukMidnight(date, 1) - midnight === 24 * HOUR_MS) {
    return midnight + hour * HOUR_MS;
  }
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  const start = new TZDate(year, month - 1, day, hour, UK_TIME_ZONE).getTime();
  // In March 01:00 does not exist: the date library moves it to 02:00, which has a cell of its own.
  return new TZDate(start, UK_TIME_ZONE).getHours() === hour ? start : null;
}

const overlap = (a: { from: number; to: number }, b: { from: number; to: number }) =>
  a.from < b.to && b.from < a.to;

/**
 * The seven days of the availability calendar from `monday` (D-41): the charger's reservations
 * as blocks (the visitor's own told apart), cut at midnight into each day they cover, the term
 * picked in the form, what cannot be booked any more, and which hours a click may pick.
 */
export function calendarWeek(
  monday: string,
  bookings: readonly Booking[],
  selected: Interval | undefined,
  now: number,
): CalendarDay[] {
  const latest = latestStart(now);
  const today = ukDate(now);
  const { last } = bookableDays(now);
  const reservations = bookings.map((booking) => ({
    ...booking,
    from: Date.parse(booking.start),
    to: Date.parse(booking.end),
  }));
  const picked = selected && { from: Date.parse(selected.start), to: Date.parse(selected.end) };
  const conflict = picked !== undefined && reservations.some((other) => overlap(other, picked));

  return Array.from({ length: 7 }, (_, index): CalendarDay => {
    const date = addDays(monday, index);
    const blocks: CalendarBlock[] = [];
    for (const reservation of reservations) {
      const place = placeInDay(date, reservation.from, reservation.to);
      if (place) {
        blocks.push({
          kind: reservation.mine ? 'mine' : 'busy',
          start: reservation.start,
          end: reservation.end,
          ...place,
          conflict: false,
        });
      }
    }
    const pickedPlace = selected && picked && placeInDay(date, picked.from, picked.to);
    if (selected && pickedPlace) {
      blocks.push({ kind: 'selected', ...selected, ...pickedPlace, conflict });
    }

    const cells = Array.from({ length: CALENDAR_HOURS }, (_, hour): CalendarCell => {
      const start = hourStart(date, hour);
      if (start === null) {
        return { hour, start: null, open: false };
      }
      const open =
        start >= now &&
        start <= latest &&
        !reservations.some((reservation) => reservation.from <= start && start < reservation.to);
      return { hour, start: new Date(start).toISOString(), open };
    });

    const unavailable =
      date < today || date > last ? 1 : date === today ? clockMinutes(now) / DAY_MINUTES : 0;
    return { date, blocks, unavailable, cells };
  });
}
