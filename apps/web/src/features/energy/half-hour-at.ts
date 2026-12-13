import type { DayMix, HalfHourShare } from '@ev/shared';

const HALF_HOUR_MS = 30 * 60 * 1000;

export function halfHourAt(days: readonly DayMix[], now: Date | number): HalfHourShare | null {
  const time = new Date(now).getTime();
  for (const day of days) {
    for (const slot of day.slots) {
      const from = Date.parse(slot.from);
      if (from <= time && time < from + HALF_HOUR_MS) {
        return slot;
      }
    }
  }
  return null;
}
