import type { TrafficHour } from '@ev/shared';

/** Errors are drawn this many times taller, so a handful shows next to a thousand requests. */
export const ERROR_SCALE = 20;

/** One bar of the traffic chart: heights in % of the tallest bar. */
export interface TrafficBar {
  hour: string;
  requests: number;
  errors: number;
  requestsPct: number;
  errorsPct: number;
  /** The hour still going, drawn apart (design `Admin`). */
  current: boolean;
}

/** The bars of the 24-hour chart, the last hour being the current one (D-205). */
export function trafficBars(hours: readonly TrafficHour[]): TrafficBar[] {
  const errorsOf = (hour: TrafficHour) => hour.clientErrors + hour.serverErrors;
  const tallest = Math.max(1, ...hours.map((hour) => hour.requests + errorsOf(hour) * ERROR_SCALE));
  return hours.map((hour, index) => ({
    hour: hour.hour,
    requests: hour.requests,
    errors: errorsOf(hour),
    requestsPct: (hour.requests / tallest) * 100,
    errorsPct: ((errorsOf(hour) * ERROR_SCALE) / tallest) * 100,
    current: index === hours.length - 1,
  }));
}

/** The busiest hour and the one with the most errors, for the chart's text alternative. */
export function trafficPeaks(bars: readonly TrafficBar[]): {
  busiest: TrafficBar | undefined;
  mostErrors: TrafficBar | undefined;
} {
  const max = (key: 'requests' | 'errors') =>
    bars.reduce<TrafficBar | undefined>(
      (best, bar) => (bar[key] > 0 && (!best || bar[key] > best[key]) ? bar : best),
      undefined,
    );
  return { busiest: max('requests'), mostErrors: max('errors') };
}
