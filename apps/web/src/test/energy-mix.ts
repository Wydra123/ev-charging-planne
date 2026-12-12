import type { EnergyMixResponse } from '@ev/shared';

/**
 * The forecast of the design (fetched 9 December 2026, 13:40 UK): the day after tomorrow is
 * forecast only up to 15:00 (30 of 48 slots), tomorrow is the cleanest. Clean shares are the sums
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
    },
  ],
};
