import { TZDate, tzOffset } from '@date-fns/tz';
import { format } from 'date-fns';

import { UK_TIME_ZONE } from '../energy/domain/uk-day-ranges';
import { InvalidStartTimeError } from './reserve-input.errors';
import { joinRange } from './format-time';

export const UK_TIME_FORMAT = 'YYYY-MM-DD HH:mm';

const UK_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/;
const MINUTE_MS = 60 * 1000;
const UK_OFFSETS = [60, 0];

export function parseUkTime(text: string): Date {
  const match = UK_TIME_PATTERN.exec(text.trim());
  if (!match) {
    throw new InvalidStartTimeError(text, `use ${UK_TIME_FORMAT}, UK time`);
  }
  const [year, month, day, hour, minute] = match.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const asUtc = Date.UTC(year, month - 1, day, hour, minute);
  const check = new Date(asUtc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day ||
    check.getUTCHours() !== hour ||
    check.getUTCMinutes() !== minute
  ) {
    throw new InvalidStartTimeError(text, 'there is no such date or time');
  }

  for (const offset of UK_OFFSETS) {
    const instant = new Date(asUtc - offset * MINUTE_MS);
    if (tzOffset(UK_TIME_ZONE, instant) === offset) {
      return instant;
    }
  }
  throw new InvalidStartTimeError(text, 'this time is skipped when the UK clocks go forward');
}

export function formatUkTime(iso: string): string {
  return format(new TZDate(iso, UK_TIME_ZONE), 'yyyy-MM-dd HH:mm');
}

export function formatUkRange(startIso: string, endIso: string): string {
  return joinRange(formatUkTime(startIso), formatUkTime(endIso), 'UK time');
}
