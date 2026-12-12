import { describe, expect, it } from 'vitest';

import {
  BestWindowQuerySchema,
  BestWindowResponseSchema,
  CLEAN_FUELS,
  type DayMix,
  EnergyMixResponseSchema,
  FUELS,
} from './energy';

// Day from the D-30 example (fixture of 2026-12-09); the other days only need a valid shape.
// Only its first half-hours: the schema does not compare the list's length with `slotsAvailable`.
const fullDay: DayMix = {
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
  cleanShare: 59.39,
  slotsAvailable: 48,
  slotsExpected: 48,
  isComplete: true,
  slots: [
    { from: '2026-12-09T00:00:00Z', cleanShare: 74.3 },
    { from: '2026-12-09T00:30:00Z', cleanShare: 74.9 },
  ],
};

const emptyDay: DayMix = {
  date: '2026-12-11',
  fuels: {},
  cleanShare: null,
  slotsAvailable: 0,
  slotsExpected: 48,
  isComplete: false,
  slots: [],
};

const mixResponse = {
  generatedAt: '2026-12-09T13:40:00Z',
  stale: false,
  cleanestDate: '2026-12-10',
  days: [fullDay, { ...fullDay, date: '2026-12-10', cleanShare: 66.7 }, emptyDay],
};

describe('fuels', () => {
  it('counts exactly biomass, nuclear, hydro, wind and solar as clean', () => {
    expect([...CLEAN_FUELS].sort()).toEqual(['biomass', 'hydro', 'nuclear', 'solar', 'wind']);
  });

  it('lists every clean fuel among the known fuels', () => {
    expect(CLEAN_FUELS.every((fuel) => (FUELS as readonly string[]).includes(fuel))).toBe(true);
  });
});

describe('BestWindowQuerySchema', () => {
  it.each(['1', '3', '6'])('accepts hours=%s from a query string', (hours) => {
    expect(BestWindowQuerySchema.parse({ hours })).toEqual({ hours: Number(hours) });
  });

  it.each(['0', '7', 'abc', '1.5', '', '-1'])('rejects hours=%j', (hours) => {
    expect(BestWindowQuerySchema.safeParse({ hours }).success).toBe(false);
  });

  it('rejects a missing hours parameter', () => {
    expect(BestWindowQuerySchema.safeParse({}).success).toBe(false);
  });
});

describe('EnergyMixResponseSchema', () => {
  it('accepts the documented response with a day without data', () => {
    expect(EnergyMixResponseSchema.parse(mixResponse)).toEqual(mixResponse);
  });

  it('requires exactly three days', () => {
    const twoDays = { ...mixResponse, days: mixResponse.days.slice(0, 2) };

    expect(EnergyMixResponseSchema.safeParse(twoDays).success).toBe(false);
  });

  it('rejects instants with an offset instead of Z', () => {
    const withOffset = { ...mixResponse, generatedAt: '2026-12-09T14:40:00+01:00' };

    expect(EnergyMixResponseSchema.safeParse(withOffset).success).toBe(false);
  });

  it('requires the half-hours of each day', () => {
    const { slots: _slots, ...withoutSlots } = fullDay;
    const [, ...otherDays] = mixResponse.days;

    const result = EnergyMixResponseSchema.safeParse({
      ...mixResponse,
      days: [withoutSlots, ...otherDays],
    });

    expect(result.success).toBe(false);
  });

  it('rejects a half-hour whose start has an offset instead of Z', () => {
    const [, ...otherDays] = mixResponse.days;
    const withOffset = {
      ...mixResponse,
      days: [
        { ...fullDay, slots: [{ from: '2026-12-09T01:00:00+01:00', cleanShare: 74.3 }] },
        ...otherDays,
      ],
    };

    expect(EnergyMixResponseSchema.safeParse(withOffset).success).toBe(false);
  });

  it('rejects an unknown fuel', () => {
    const [, ...otherDays] = mixResponse.days;
    const unknownFuel = {
      ...mixResponse,
      days: [{ ...fullDay, fuels: { coal: 1, peat: 2 } }, ...otherDays],
    };

    const result = EnergyMixResponseSchema.safeParse(unknownFuel);

    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({ code: 'unrecognized_keys', path: ['days', 0, 'fuels'] }),
    ]);
  });
});

describe('BestWindowResponseSchema', () => {
  it('accepts the documented response', () => {
    const response = {
      generatedAt: '2026-12-09T13:40:00Z',
      stale: false,
      window: {
        start: '2026-12-10T03:00:00Z',
        end: '2026-12-10T06:00:00Z',
        hours: 3,
        cleanShare: 79.17,
      },
    };

    expect(BestWindowResponseSchema.parse(response)).toEqual(response);
  });
});
