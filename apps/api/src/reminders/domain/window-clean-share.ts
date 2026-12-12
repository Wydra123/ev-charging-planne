const SLOT_MS = 30 * 60 * 1000;

export interface ForecastSlot {
  from: Date;
  to: Date;
  /** 0–100. */
  cleanShare: number;
}

/**
 * Average clean share of `[start, end)` from half-hour forecast slots (sorted, without
 * duplicates), or `undefined` when the forecast misses any half-hour of it: a share of part of the
 * reservation would say more than the forecast knows.
 */
export function windowCleanShare(
  slots: readonly ForecastSlot[],
  start: Date,
  end: Date,
): number | undefined {
  const inside = slots.filter((slot) => slot.from >= start && slot.to <= end);
  const halfHours = (end.getTime() - start.getTime()) / SLOT_MS;
  if (halfHours < 1 || inside.length !== halfHours) {
    return undefined;
  }
  return inside.reduce((sum, slot) => sum + slot.cleanShare, 0) / inside.length;
}
