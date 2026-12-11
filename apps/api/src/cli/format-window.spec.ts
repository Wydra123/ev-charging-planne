import type { BestWindowResponse } from '@ev/shared';
import pc from 'picocolors';
import { describe, expect, it } from 'vitest';

import type { CleanShareForecast } from '../energy/energy.service';
import { formatWindow } from './format-window';

const plain = pc.createColors(false);
const HALF_HOUR_MS = 30 * 60 * 1000;

/** Half-hours from `from`, two per value, so each value becomes one hourly bar. */
function forecast(from: string, hourly: (number | null)[]): CleanShareForecast {
  const start = Date.parse(from);
  const slots = hourly.flatMap((value, hour) =>
    value === null
      ? []
      : [0, 1].map((half) => ({
          from: new Date(start + (hour * 2 + half) * HALF_HOUR_MS).toISOString(),
          to: new Date(start + (hour * 2 + half + 1) * HALF_HOUR_MS).toISOString(),
          cleanShare: value,
        })),
  );
  return { generatedAt: '2026-12-09T13:40:00.000Z', stale: false, slots };
}

const response: BestWindowResponse = {
  generatedAt: '2026-12-09T13:40:00.000Z',
  stale: false,
  window: {
    start: '2026-12-09T16:00:00.000Z',
    end: '2026-12-09T18:00:00.000Z',
    hours: 2,
    cleanShare: 79.17,
  },
};

const lines = (text: string) => text.split('\n');

describe('formatWindow', () => {
  it('shows the window and its average clean share', () => {
    const text = formatWindow(response, forecast('2026-12-09T14:00:00Z', [10]), plain);

    expect(lines(text).slice(0, 2)).toEqual([
      'Cleanest 2-hour window: 2026-12-09 16:00–18:00 UTC',
      'Average clean energy: 79.2 %',
    ]);
  });

  it('shows both dates when the window crosses midnight', () => {
    const overnight = {
      ...response,
      window: {
        ...response.window,
        start: '2026-12-09T23:00:00.000Z',
        end: '2026-12-10T01:00:00.000Z',
      },
    };

    expect(formatWindow(overnight, forecast('2026-12-09T14:00:00Z', [10]), plain)).toContain(
      '2026-12-09 23:00 – 2026-12-10 01:00 UTC',
    );
  });

  it('draws one bar per hour scaled from the lowest to the highest value', () => {
    const text = formatWindow(
      response,
      forecast('2026-12-09T14:00:00Z', [20, 30, 80, 80, 50, 45]),
      plain,
    );

    expect(text).toContain('Clean energy per hour (▁ 20 % … █ 80 %):');
    expect(lines(text)).toContain('▁▂██▅▄');
  });

  it('marks the hours of the window', () => {
    const text = formatWindow(
      response,
      forecast('2026-12-09T14:00:00Z', [20, 30, 80, 80, 50]),
      plain,
    );
    const sparkline = lines(text).indexOf('▁▂██▅');

    expect(lines(text)[sparkline + 1]).toBe('  ^^');
    expect(lines(text)[sparkline + 2]).toBe('2026-12-09 14:00 UTC → 2026-12-09 19:00 UTC');
  });

  it('aligns the bars to whole hours when the forecast starts at half past', () => {
    const data = forecast('2026-12-09T14:00:00Z', [20, 30, 80, 80, 50]);
    const text = formatWindow(response, { ...data, slots: data.slots.slice(1) }, plain);

    expect(lines(text)).toContain('▁▂██▅');
    expect(lines(text)).toContain('  ^^');
  });

  it('leaves a gap for an hour without data', () => {
    const text = formatWindow(
      response,
      forecast('2026-12-09T14:00:00Z', [20, null, 80, 80]),
      plain,
    );

    expect(lines(text)).toContain('▁ ██');
  });

  it('uses a middle bar when every hour is equally clean', () => {
    const text = formatWindow(response, forecast('2026-12-09T14:00:00Z', [50, 50, 50]), plain);

    expect(lines(text)).toContain('▅▅▅');
  });

  it('omits the sparkline when there is no forecast', () => {
    const text = formatWindow(response, { ...forecast('2026-12-09T14:00:00Z', []) }, plain);

    expect(text).not.toContain('Clean energy per hour');
    expect(text).toContain('Data from 2026-12-09 13:40 UTC');
  });

  it('warns about stale data', () => {
    const text = formatWindow(
      { ...response, stale: true },
      forecast('2026-12-09T14:00:00Z', [10]),
      plain,
    );

    expect(text).toContain('showing cached data');
  });
});
