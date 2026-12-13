import type { BestWindowResponse, ChargingWindow } from '@ev/shared';

import { MIX } from './energy-mix';

/**
 * The cleanest windows for 1–6 hours in the API's fixture at 13:40 UK on 9 December 2026, the
 * design's moment: the oracle in README.md, section Testy.
 */
const WINDOWS: Record<number, ChargingWindow> = {
  1: { start: '2026-12-10T04:00:00Z', end: '2026-12-10T05:00:00Z', hours: 1, cleanShare: 80.7 },
  2: { start: '2026-12-10T03:30:00Z', end: '2026-12-10T05:30:00Z', hours: 2, cleanShare: 79.78 },
  3: { start: '2026-12-10T03:00:00Z', end: '2026-12-10T06:00:00Z', hours: 3, cleanShare: 79.17 },
  4: { start: '2026-12-10T02:30:00Z', end: '2026-12-10T06:30:00Z', hours: 4, cleanShare: 77.93 },
  5: { start: '2026-12-10T02:00:00Z', end: '2026-12-10T07:00:00Z', hours: 5, cleanShare: 76.82 },
  6: { start: '2026-12-10T01:30:00Z', end: '2026-12-10T07:30:00Z', hours: 6, cleanShare: 75.86 },
};

/** The API's answer for `hours` of charging, or `undefined` for hours it would refuse. */
export function bestWindow(hours: number): BestWindowResponse | undefined {
  const window = WINDOWS[hours];
  return window && { generatedAt: MIX.generatedAt, stale: false, window };
}
