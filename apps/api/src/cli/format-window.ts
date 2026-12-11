import type { BestWindowResponse } from '@ev/shared';
import type { Colors } from 'picocolors/types';

import type { CleanShareForecast } from '../energy/energy.service';
import { formatInstant, formatRange } from './format-time';

const BARS = '▁▂▃▄▅▆▇█';
const HOUR_MS = 60 * 60 * 1000;

interface HourBar {
  start: number;
  end: number;
  /** Average of the half-hours in this hour; `null` for a gap in the data. */
  cleanShare: number | null;
}

/**
 * Renders the best charging window and a sparkline of the clean share over the forecast, one bar
 * per hour (48 bars fit an 80-column terminal), with the window's hours highlighted and marked `^`.
 *
 * @param colors picocolors instance; tests pass `createColors(false)` to compare plain text.
 */
export function formatWindow(
  response: BestWindowResponse,
  forecast: CleanShareForecast,
  colors: Colors,
): string {
  const { window } = response;
  const lines = [
    `Cleanest ${window.hours}-hour window: ${colors.bold(formatRange(window.start, window.end))}`,
    `Average clean energy: ${colors.green(colors.bold(`${window.cleanShare.toFixed(1)} %`))}`,
  ];

  const bars = hourlyBars(forecast.slots);
  const values = bars.flatMap((bar) => (bar.cleanShare === null ? [] : [bar.cleanShare]));
  const first = bars[0];
  const last = bars.at(-1);
  if (first && last && values.length > 0) {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const windowStart = Date.parse(window.start);
    const windowEnd = Date.parse(window.end);
    const inWindow = (bar: HourBar) => bar.start < windowEnd && bar.end > windowStart;

    lines.push(
      '',
      `Clean energy per hour (▁ ${min.toFixed(0)} % … █ ${max.toFixed(0)} %):`,
      bars
        .map((bar) => {
          const symbol = bar.cleanShare === null ? ' ' : barSymbol(bar.cleanShare, min, max);
          return inWindow(bar) ? colors.green(symbol) : symbol;
        })
        .join(''),
      colors.green(
        bars
          .map((bar) => (inWindow(bar) ? '^' : ' '))
          .join('')
          .trimEnd(),
      ),
      colors.dim(
        `${formatInstant(new Date(first.start).toISOString())} → ${formatInstant(new Date(last.end).toISOString())}`,
      ),
    );
  }

  lines.push('', `Data from ${formatInstant(response.generatedAt)}`);
  if (response.stale) {
    lines.push(colors.yellow('⚠ the Carbon Intensity API is unavailable; showing cached data'));
  }
  return lines.join('\n');
}

/** Averages the half-hours into whole UTC hours, so a window starting on the hour gets `hours` bars. */
function hourlyBars(slots: CleanShareForecast['slots']): HourBar[] {
  const first = slots[0];
  const last = slots.at(-1);
  if (!first || !last) {
    return [];
  }

  const origin = Math.floor(Date.parse(first.from) / HOUR_MS) * HOUR_MS;
  const count = Math.ceil((Date.parse(last.to) - origin) / HOUR_MS);
  const hours = Array.from({ length: count }, () => [] as number[]);
  for (const slot of slots) {
    hours[Math.floor((Date.parse(slot.from) - origin) / HOUR_MS)]?.push(slot.cleanShare);
  }

  return hours.map((values, i) => ({
    start: origin + i * HOUR_MS,
    end: origin + (i + 1) * HOUR_MS,
    cleanShare: values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length,
  }));
}

/** Bar height relative to the forecast's own range, so that small differences stay visible. */
function barSymbol(value: number, min: number, max: number): string {
  if (max === min) {
    return BARS.charAt(BARS.length / 2);
  }
  return BARS.charAt(Math.round(((value - min) / (max - min)) * (BARS.length - 1)));
}
