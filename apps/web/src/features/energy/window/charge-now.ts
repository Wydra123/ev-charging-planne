import type { CleanShareSlot } from '@ev/shared';

const HALF_HOUR_MS = 30 * 60 * 1000;

export interface ChargeNow {
  start: string;
  end: string;
  /** Average clean share of the window's half-hours, in percent. */
  cleanShare: number;
}

/**
 * „Ładowanie od razu” (D-185): `hours` of charging from the forecast's first whole half-hour, the
 * earliest window the API could pick (D-14), to set against the cleanest one. Shares are averaged
 * in whole tenths, as the API averages a window (D-15).
 *
 * @param slots the half-hours of `GET /api/energy/slots`, in time order.
 * @returns `null` when the forecast does not start within half an hour of `now` or has a gap in
 *   the window.
 */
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
