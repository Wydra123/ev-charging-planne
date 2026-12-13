import { describe, expect, it } from 'vitest';

import { trafficBars, trafficPeaks } from './traffic-bars';

const hour = (at: string, requests: number, clientErrors = 0, serverErrors = 0) => ({
  hour: at,
  requests,
  clientErrors,
  serverErrors,
});

describe('trafficBars', () => {
  it('scales the bars to the tallest one, errors 20 times taller', () => {
    const bars = trafficBars([
      hour('2026-12-09T12:00:00.000Z', 100, 3, 2),
      hour('2026-12-09T13:00:00.000Z', 50),
    ]);

    expect(bars).toEqual([
      {
        hour: '2026-12-09T12:00:00.000Z',
        requests: 100,
        errors: 5,
        requestsPct: 50,
        errorsPct: 50,
        current: false,
      },
      {
        hour: '2026-12-09T13:00:00.000Z',
        requests: 50,
        errors: 0,
        requestsPct: 25,
        errorsPct: 0,
        current: true,
      },
    ]);
  });

  it('draws nothing for a quiet day', () => {
    const [bar] = trafficBars([hour('2026-12-09T13:00:00.000Z', 0)]);

    expect(bar).toMatchObject({ requestsPct: 0, errorsPct: 0 });
  });
});

describe('trafficPeaks', () => {
  it('finds the busiest hour and the one with the most errors', () => {
    const bars = trafficBars([
      hour('2026-12-09T11:00:00.000Z', 80, 4),
      hour('2026-12-09T12:00:00.000Z', 120, 1),
      hour('2026-12-09T13:00:00.000Z', 10),
    ]);

    const peaks = trafficPeaks(bars);

    expect(peaks.busiest?.hour).toBe('2026-12-09T12:00:00.000Z');
    expect(peaks.mostErrors?.hour).toBe('2026-12-09T11:00:00.000Z');
  });

  it('has no peaks without requests or errors', () => {
    expect(trafficPeaks(trafficBars([hour('2026-12-09T13:00:00.000Z', 0)]))).toEqual({
      busiest: undefined,
      mostErrors: undefined,
    });
  });
});
