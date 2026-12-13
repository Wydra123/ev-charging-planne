import { TZDate } from '@date-fns/tz';
import type { Booking } from '@ev/shared';

import { UK_TIME_ZONE } from '@/features/energy/uk-zone';

import { addDays, addMonths } from './calendar-month';
import { bookableDays, latestStart, ukDate, ukMidnight } from './start-slots';

const DAY_MINUTES = 24 * 60;
const HOUR_MS = 60 * 60 * 1000;

export const CALENDAR_HOURS = 24;

export interface Interval {
  start: string;
  end: string;
}

export interface CalendarBlock extends Interval {
  kind: 'mine' | 'busy' | 'selected';
  top: number;
  height: number;
  conflict: boolean;
}

export interface CalendarCell {
  hour: number;
  start: string | null;
  open: boolean;
}

export interface CalendarDay {
  date: string;
  blocks: CalendarBlock[];
  unavailable: number;
  cells: CalendarCell[];
}

export function mondayOf(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

export function weekRange(monday: string): Interval {
  return {
    start: new Date(ukMidnight(monday)).toISOString(),
    end: new Date(ukMidnight(monday, 7)).toISOString(),
  };
}

export function monthRange(month: string): Interval {
  return {
    start: new Date(ukMidnight(`${month}-01`)).toISOString(),
    end: new Date(ukMidnight(`${addMonths(month, 1)}-01`)).toISOString(),
  };
}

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

function clockMinutes(instant: number): number {
  const time = new TZDate(instant, UK_TIME_ZONE);
  return time.getHours() * 60 + time.getMinutes();
}

function placeInDay(date: string, start: number, end: number) {
  const dayStart = ukMidnight(date);
  const dayEnd = ukMidnight(date, 1);
  const from = Math.max(start, dayStart);
  const to = Math.min(end, dayEnd);
  if (from >= to) {
    return null;
  }
  const top = from === dayStart ? 0 : clockMinutes(from);
  const bottom = to === dayEnd ? DAY_MINUTES : clockMinutes(to);
  return { top: top / DAY_MINUTES, height: Math.max(bottom - top, 0) / DAY_MINUTES };
}

function hourStart(date: string, hour: number): number | null {
  const midnight = ukMidnight(date);
  if (ukMidnight(date, 1) - midnight === 24 * HOUR_MS) {
    return midnight + hour * HOUR_MS;
  }
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  const start = new TZDate(year, month - 1, day, hour, UK_TIME_ZONE).getTime();
  return new TZDate(start, UK_TIME_ZONE).getHours() === hour ? start : null;
}

const overlap = (a: { from: number; to: number }, b: { from: number; to: number }) =>
  a.from < b.to && b.from < a.to;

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
