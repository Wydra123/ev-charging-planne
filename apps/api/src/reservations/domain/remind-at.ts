const MINUTE_MS = 60 * 1000;

/**
 * When the reminder of a reservation starting at `start` is due: `leadMin` minutes before it
 * (D-190). `null` when that moment is not after `now`: a reminder right after booking would only
 * repeat what the visitor has just seen, so such a reservation gets none.
 */
export function remindAt(start: Date, leadMin: number, now: Date): Date | null {
  const at = new Date(start.getTime() - leadMin * MINUTE_MS);
  return at > now ? at : null;
}
