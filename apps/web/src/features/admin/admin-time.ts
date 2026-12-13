import type { Format } from '@/i18n/format';

export function adminTime(format: Format, at: string, now: string): string {
  const time = format.dateTime(at, { timeZone: 'UTC', hour: '2-digit', minute: '2-digit' });
  if (at.slice(0, 10) === now.slice(0, 10)) {
    return time;
  }
  return `${format.dateTime(at, { timeZone: 'UTC', day: 'numeric', month: 'numeric' })} ${time}`;
}
