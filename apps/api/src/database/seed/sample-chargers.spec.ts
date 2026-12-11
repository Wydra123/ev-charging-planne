import { ChargerSchema } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { SAMPLE_CHARGERS } from './sample-chargers';

// Rough bounding box of Great Britain and Northern Ireland.
const UK = { minLat: 49.9, maxLat: 60.9, minLng: -8.2, maxLng: 1.8 };

describe('SAMPLE_CHARGERS', () => {
  it.each(SAMPLE_CHARGERS.map((charger) => [charger.code, charger] as const))(
    '%s is a valid charger',
    (_code, charger) => {
      expect(ChargerSchema.omit({ id: true }).parse(charger)).toEqual(charger);
    },
  );

  it('has unique codes, which the seed upserts by', () => {
    const codes = SAMPLE_CHARGERS.map((charger) => charger.code);

    expect(new Set(codes).size).toBe(codes.length);
  });

  it('lies in the UK', () => {
    for (const { lat, lng } of SAMPLE_CHARGERS) {
      expect(lat).toBeGreaterThanOrEqual(UK.minLat);
      expect(lat).toBeLessThanOrEqual(UK.maxLat);
      expect(lng).toBeGreaterThanOrEqual(UK.minLng);
      expect(lng).toBeLessThanOrEqual(UK.maxLng);
    }
  });

  it('covers several cities with 4–5 chargers', () => {
    expect(SAMPLE_CHARGERS.length).toBeGreaterThanOrEqual(4);
    expect(SAMPLE_CHARGERS.length).toBeLessThanOrEqual(5);
    expect(new Set(SAMPLE_CHARGERS.map((charger) => charger.city)).size).toBeGreaterThanOrEqual(4);
  });
});
