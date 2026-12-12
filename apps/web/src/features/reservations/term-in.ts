import type { Format } from '@/i18n/format';

/** A reservation's day and hours on the clock of a time zone. */
export interface Term {
  /** E.g. „czw., 10.12” or “Thu 10/12”. */
  day: string;
  from: string;
  to: string;
}

/** How the reservation screens write a term `[start, end)`, e.g. „czw., 10.12, 03:00–06:00”. */
export function termIn(format: Format, start: string, end: string, timeZone: string): Term {
  const time = { timeZone, hour: '2-digit', minute: '2-digit' } as const;
  return {
    day: format.dateTime(start, { timeZone, weekday: 'short', day: 'numeric', month: 'numeric' }),
    from: format.dateTime(start, time),
    to: format.dateTime(end, time),
  };
}
