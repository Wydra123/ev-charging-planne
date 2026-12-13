import type { CleanShareSlot } from '@ev/shared';

export function windowShare(
  slots: readonly CleanShareSlot[],
  start: string,
  end: string,
): number | null {
  const from = Date.parse(start);
  const to = Date.parse(end);
  const window = slots.filter((slot) => Date.parse(slot.from) >= from && Date.parse(slot.to) <= to);
  const first = window[0];
  const last = window.at(-1);
  if (!first || !last || Date.parse(first.from) !== from || Date.parse(last.to) !== to) {
    return null;
  }
  const contiguous = window.every(
    (slot, index) => index === 0 || window[index - 1]?.to === slot.from,
  );
  if (!contiguous) {
    return null;
  }
  const tenths = window.reduce((sum, slot) => sum + Math.round(slot.cleanShare * 10), 0);
  return tenths / window.length / 10;
}
