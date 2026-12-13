import type { TrafficHour } from '@ev/shared';

export const ERROR_SCALE = 20;

export interface TrafficBar {
  hour: string;
  requests: number;
  errors: number;
  requestsPct: number;
  errorsPct: number;
  current: boolean;
}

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
