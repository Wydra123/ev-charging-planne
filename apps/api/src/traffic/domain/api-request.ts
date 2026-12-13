export interface ApiRequest {
  at: Date;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  actor: string | null;
}

export const HOUR_MS = 60 * 60 * 1000;

export function hourStart(at: Date): Date {
  return new Date(Math.floor(at.getTime() / HOUR_MS) * HOUR_MS);
}
