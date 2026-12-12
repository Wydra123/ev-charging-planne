import type { AdminOverview } from '@ev/shared';

import { HOUR_MS, hourStart } from '../../traffic/domain/api-request';

/** How many UTC hours of traffic the overview shows, the current one included. */
export const TRAFFIC_HOURS = 24;

/** One stored hour of traffic (D-204). */
export interface StoredHour {
  hour: Date;
  requests: number;
  clientErrors: number;
  serverErrors: number;
  /** The sum of the response times of the hour's requests. */
  durationMs: number;
}

/** The first of the {@link TRAFFIC_HOURS} hours shown at `now`; the current hour is the last. */
export function trafficDayStart(now: Date): Date {
  return new Date(hourStart(now).getTime() - (TRAFFIC_HOURS - 1) * HOUR_MS);
}

/**
 * The traffic of the last {@link TRAFFIC_HOURS} UTC hours at `now`: every hour, quiet ones as
 * zeros (only hours with requests are stored), and the totals. The response time is an average,
 * because only sums are stored per hour (D-205).
 */
export function trafficDay(stored: StoredHour[], now: Date): AdminOverview['traffic'] {
  const start = trafficDayStart(now).getTime();
  const byHour = new Map(stored.map((row) => [row.hour.getTime(), row]));
  let requests = 0;
  let clientErrors = 0;
  let serverErrors = 0;
  let durationMs = 0;

  const hours = Array.from({ length: TRAFFIC_HOURS }, (_, index) => {
    const hour = start + index * HOUR_MS;
    const row = byHour.get(hour);
    requests += row?.requests ?? 0;
    clientErrors += row?.clientErrors ?? 0;
    serverErrors += row?.serverErrors ?? 0;
    durationMs += row?.durationMs ?? 0;
    return {
      hour: new Date(hour).toISOString(),
      requests: row?.requests ?? 0,
      clientErrors: row?.clientErrors ?? 0,
      serverErrors: row?.serverErrors ?? 0,
    };
  });

  return {
    hours,
    requests,
    clientErrors,
    serverErrors,
    averageMs: requests > 0 ? Math.round(durationMs / requests) : null,
  };
}
