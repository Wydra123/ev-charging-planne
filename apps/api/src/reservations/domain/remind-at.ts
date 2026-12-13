const MINUTE_MS = 60 * 1000;

export function remindAt(start: Date, leadMin: number, now: Date): Date | null {
  const at = new Date(start.getTime() - leadMin * MINUTE_MS);
  return at > now ? at : null;
}
