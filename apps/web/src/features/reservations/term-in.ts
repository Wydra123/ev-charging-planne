import type { Format } from '@/i18n/format';

export interface Term {
  day: string;
  from: string;
  to: string;
}

export function termIn(format: Format, start: string, end: string, timeZone: string): Term {
  const time = { timeZone, hour: '2-digit', minute: '2-digit' } as const;
  return {
    day: format.dateTime(start, { timeZone, weekday: 'short', day: 'numeric', month: 'numeric' }),
    from: format.dateTime(start, time),
    to: format.dateTime(end, time),
  };
}
