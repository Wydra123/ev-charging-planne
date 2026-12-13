import type { CleanShareSlot } from '@ev/shared';

const HALF_HOUR_MS = 30 * 60 * 1000;

export interface ChargeNow {
  start: string;
  end: string;
  cleanShare: number;
}

export function chargeNow(
  slots: readonly CleanShareSlot[],
  hours: number,
  now: number,
): ChargeNow | null {
  const window = slots.slice(0, hours * 2);
  const first = window[0];
  const last = window.at(-1);
  if (!first || !last || window.length < hours * 2) {
    return null;
  }
  const start = Date.parse(first.from);
  if (start < now || start - now >= HALF_HOUR_MS) {
    return null;
  }
  const contiguous = window.every(
    (slot, index) => index === 0 || window[index - 1]?.to === slot.from,
  );
  if (!contiguous) {
    return null;
  }
  const tenths = window.reduce((sum, slot) => sum + Math.round(slot.cleanShare * 10), 0);
  return { start: first.from, end: last.to, cleanShare: tenths / window.length / 10 };
}
