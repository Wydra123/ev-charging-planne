/** One answered request, as the activity log of the admin panel shows it (D-204). */
export interface ApiRequest {
  at: Date;
  method: string;
  /** Without the query string, which may hold a location (`near=…`, D-187). */
  path: string;
  status: number;
  durationMs: number;
  /** The e-mail of the signed-in user, `null` for a visitor. */
  actor: string | null;
}

export const HOUR_MS = 60 * 60 * 1000;

/** The start of the UTC hour of `at`. */
export function hourStart(at: Date): Date {
  return new Date(Math.floor(at.getTime() / HOUR_MS) * HOUR_MS);
}
