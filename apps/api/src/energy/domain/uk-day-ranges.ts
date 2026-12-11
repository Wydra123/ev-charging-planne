import { TZDate } from '@date-fns/tz';
import { addDays, format, startOfDay } from 'date-fns';

import type { TimeRange } from './normalize-slots';

/** The grid is British, so "today" is the calendar day in London (D-10). */
export const UK_TIME_ZONE = 'Europe/London';

const DAYS = 3;
const SLOT_MS = 30 * 60 * 1000;

/** One calendar day in Europe/London, as a half-open range of UTC instants. */
export interface UkDay extends TimeRange {
  /** Calendar date in London, `YYYY-MM-DD`. */
  date: string;
  /** Half-hour slots in the day: 48, or 46 / 50 on the days the clocks change. */
  slotsExpected: number;
}

/**
 * Today, tomorrow and the day after in Europe/London for the instant `now` (D-10).
 * Day boundaries are local midnights converted to UTC, so a day is 23 or 25 hours long
 * when the clocks change.
 */
export function ukDayRanges(now: Date): UkDay[] {
  const todayStart = startOfDay(new TZDate(now, UK_TIME_ZONE));

  return Array.from({ length: DAYS }, (_, offset) => {
    // Adding days to a TZDate keeps local midnight across a clock change.
    const start = addDays(todayStart, offset);
    const end = addDays(todayStart, offset + 1);
    return {
      date: format(start, 'yyyy-MM-dd'),
      start: new Date(start.getTime()),
      end: new Date(end.getTime()),
      slotsExpected: (end.getTime() - start.getTime()) / SLOT_MS,
    };
  });
}
