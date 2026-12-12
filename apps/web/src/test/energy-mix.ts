import type { EnergyMixResponse, HalfHourShare } from '@ev/shared';

const HALF_HOUR_MS = 30 * 60 * 1000;

/** Half-hours from UTC midnight of `date` (UK winter time, so also UK midnight). */
function halfHours(date: string, shares: readonly number[]): HalfHourShare[] {
  const midnight = Date.parse(`${date}T00:00:00Z`);
  return shares.map((cleanShare, i) => ({
    from: new Date(midnight + i * HALF_HOUR_MS).toISOString(),
    cleanShare,
  }));
}

/**
 * The forecast of the design (fetched 9 December 2026, 13:40 UK): the day after tomorrow is
 * forecast only up to 15:00 (30 of 48 slots), tomorrow is the cleanest. Half-hours are the curves
 * of the design, which match the API's fixture of that day. Clean shares are the sums
 * of the clean fuels, as the API computes them.
 */
export const MIX: EnergyMixResponse = {
  generatedAt: '2026-12-09T13:40:00Z',
  stale: false,
  cleanestDate: '2026-12-10',
  days: [
    {
      date: '2026-12-09',
      fuels: {
        biomass: 6.56,
        coal: 0,
        imports: 1.97,
        gas: 38.18,
        nuclear: 11.36,
        other: 0.43,
        hydro: 0.32,
        solar: 0.79,
        wind: 40.35,
      },
      cleanShare: 59.38,
      slotsAvailable: 48,
      slotsExpected: 48,
      isComplete: true,
      slots: halfHours(
        '2026-12-09',
        [
          74.3, 74.9, 75.8, 75.8, 75.0, 75.6, 78.0, 77.8, 77.7, 79.9, 77.8, 73.3, 69.0, 63.8, 60.0,
          58.6, 58.6, 58.8, 58.0, 57.5, 58.7, 58.8, 58.6, 58.1, 56.9, 56.1, 55.8, 55.0, 53.8, 51.8,
          50.6, 49.9, 49.3, 48.8, 48.3, 47.9, 47.6, 47.0, 46.4, 46.1, 45.7, 45.5, 45.5, 46.3, 47.9,
          53.7, 57.5, 62.9,
        ],
      ),
    },
    {
      date: '2026-12-10',
      fuels: {
        biomass: 3.94,
        coal: 0,
        imports: 3.25,
        gas: 30.03,
        nuclear: 11.21,
        other: 0,
        hydro: 0,
        solar: 0.84,
        wind: 50.71,
      },
      cleanShare: 66.7,
      slotsAvailable: 48,
      slotsExpected: 48,
      isComplete: true,
      slots: halfHours(
        '2026-12-10',
        [
          64.7, 67.2, 68.4, 71.2, 72.7, 74.9, 77.7, 79.2, 80.5, 80.9, 78.5, 78.2, 73.5, 72.1, 70.9,
          69.2, 69.1, 69.1, 68.9, 68.9, 69.7, 69.4, 69.6, 69.2, 69.0, 69.0, 68.5, 66.8, 64.4, 61.4,
          60.2, 59.3, 58.3, 57.9, 57.9, 57.7, 57.3, 56.9, 56.7, 56.8, 57.0, 56.7, 55.8, 59.8, 62.4,
          65.6, 66.0, 66.5,
        ],
      ),
    },
    {
      date: '2026-12-11',
      fuels: {
        biomass: 5.09,
        coal: 0,
        imports: 3.2,
        gas: 40.51,
        nuclear: 12.32,
        other: 0,
        hydro: 0,
        solar: 2.71,
        wind: 36.16,
      },
      cleanShare: 56.28,
      slotsAvailable: 30,
      slotsExpected: 48,
      isComplete: false,
      slots: halfHours(
        '2026-12-11',
        [
          65.4, 65.5, 65.4, 65.7, 65.9, 66.4, 65.9, 66.2, 66.5, 66.5, 66.1, 67.5, 64.7, 56.9, 51.9,
          48.5, 47.7, 46.8, 47.1, 48.1, 48.6, 49.3, 49.6, 49.7, 49.6, 49.3, 49.0, 48.0, 46.2, 44.6,
        ],
      ),
    },
  ],
};
