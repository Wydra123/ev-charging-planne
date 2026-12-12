import type { EnergySlotsResponse } from '@ev/shared';

import { MIX } from './energy-mix';

const HALF_HOUR_MS = 30 * 60 * 1000;
const FIRST = Date.parse('2026-12-09T14:00:00Z');

/**
 * Clean shares of the 95 half-hours in the window horizon of the API's fixture at 13:40 UK on
 * 9 December 2026 (the design's moment), from 14:00 that day to 13:30 two days later. The same
 * forecast as the windows in best-window.ts and the design's chart.
 */
// prettier-ignore
const SHARES = [
  53.8, 51.8, 50.6, 49.9, 49.3, 48.8, 48.3, 47.9, 47.6, 47, 46.4, 46.1, 45.7, 45.5, 45.5, 46.3,
  47.9, 53.7, 57.5, 62.9, 64.7, 67.2, 68.4, 71.2, 72.7, 74.9, 77.7, 79.2, 80.5, 80.9, 78.5, 78.2,
  73.5, 72.1, 70.9, 69.2, 69.1, 69.1, 68.9, 68.9, 69.7, 69.4, 69.6, 69.2, 69, 69, 68.5, 66.8, 64.4,
  61.4, 60.2, 59.3, 58.3, 57.9, 57.9, 57.7, 57.3, 56.9, 56.7, 56.8, 57, 56.7, 55.8, 59.8, 62.4,
  65.6, 66, 66.5, 65.4, 65.5, 65.4, 65.7, 65.9, 66.4, 65.9, 66.2, 66.5, 66.5, 66.1, 67.5, 64.7,
  56.9, 51.9, 48.5, 47.7, 46.8, 47.1, 48.1, 48.6, 49.3, 49.6, 49.7, 49.6, 49.3, 49,
];

/** The API's answer of `GET /api/energy/slots` at the design's moment. */
export const ENERGY_SLOTS: EnergySlotsResponse = {
  generatedAt: MIX.generatedAt,
  stale: false,
  slots: SHARES.map((cleanShare, index) => ({
    from: new Date(FIRST + index * HALF_HOUR_MS).toISOString(),
    to: new Date(FIRST + (index + 1) * HALF_HOUR_MS).toISOString(),
    cleanShare,
  })),
};
