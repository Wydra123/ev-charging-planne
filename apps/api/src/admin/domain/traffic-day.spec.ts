import { describe, expect, it } from 'vitest';

import { TRAFFIC_HOURS, trafficDay, trafficDayStart } from './traffic-day';

const NOW = new Date('2027-01-10T08:41:07Z');

function hour(at: string, requests: number, durationMs = requests * 10, errors = [0, 0]) {
  return {
    hour: new Date(at),
    requests,
    clientErrors: errors[0] ?? 0,
    serverErrors: errors[1] ?? 0,
    durationMs,
  };
}

describe('trafficDayStart', () => {
  it('is 23 hours before the start of the current hour', () => {
    expect(trafficDayStart(NOW)).toEqual(new Date('2027-01-09T09:00:00Z'));
  });
});

describe('trafficDay', () => {
  it('lists 24 hours, oldest first and the current one last, quiet hours as zeros', () => {
    const traffic = trafficDay([hour('2027-01-10T07:00:00Z', 5)], NOW);

    expect(traffic.hours).toHaveLength(TRAFFIC_HOURS);
    expect(traffic.hours[0]).toEqual({
      hour: '2027-01-09T09:00:00.000Z',
      requests: 0,
      clientErrors: 0,
      serverErrors: 0,
    });
    expect(traffic.hours.at(-2)).toMatchObject({ hour: '2027-01-10T07:00:00.000Z', requests: 5 });
    expect(traffic.hours.at(-1)).toMatchObject({ hour: '2027-01-10T08:00:00.000Z', requests: 0 });
  });

  it('sums the hours and averages the response time over all requests', () => {
    const traffic = trafficDay(
      [hour('2027-01-09T09:00:00Z', 3, 30, [1, 0]), hour('2027-01-10T08:00:00Z', 1, 90, [0, 1])],
      NOW,
    );

    expect(traffic).toMatchObject({
      requests: 4,
      clientErrors: 1,
      serverErrors: 1,
      averageMs: 30,
    });
  });

  it('leaves out hours before the 24 shown', () => {
    const traffic = trafficDay([hour('2027-01-09T08:00:00Z', 7)], NOW);

    expect(traffic.requests).toBe(0);
  });

  it('has no average without requests', () => {
    expect(trafficDay([], NOW).averageMs).toBeNull();
  });
});
