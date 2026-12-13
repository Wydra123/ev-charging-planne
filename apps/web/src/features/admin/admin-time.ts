import type { Format } from '@/i18n/format';

/**
 * A time in the panel, in UTC like the design's clock: „13:30” on the day of `now`, „8.12 13:30”
 * on another day.
 */
export function adminTime(format: Format, at: string, now: string): string {
  const time = format.dateTime(at, { timeZone: 'UTC', hour: '2-digit', minute: '2-digit' });
  if (at.slice(0, 10) === now.slice(0, 10)) {
    return time;
  }
  return `${format.dateTime(at, { timeZone: 'UTC', day: 'numeric', month: 'numeric' })} ${time}`;
}
