const SLOT_MS = 30 * 60 * 1000;

export interface ForecastSlot {
  from: Date;
  to: Date;
  cleanShare: number;
}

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
