import { TZDate } from '@date-fns/tz';
import { addDays, format, startOfDay } from 'date-fns';

import type { TimeRange } from './normalize-slots';

export const UK_TIME_ZONE = 'Europe/London';

const DAYS = 3;
const SLOT_MS = 30 * 60 * 1000;

export interface UkDay extends TimeRange {
  date: string;
  slotsExpected: number;
}

export function ukDayRanges(now: Date): UkDay[] {
  const todayStart = startOfDay(new TZDate(now, UK_TIME_ZONE));

  return Array.from({ length: DAYS }, (_, offset) => {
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
