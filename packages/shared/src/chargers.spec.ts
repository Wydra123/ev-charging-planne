import { describe, expect, it } from 'vitest';

import { type Charger, ChargerSchema } from './chargers';

const charger: Charger = {
  id: '3f2b8c1e-6a4d-4e8f-9b7a-2c5d1e0f4a6b',
  code: 'LDN-01',
  name: 'King’s Cross Rapid',
  city: 'London',
  address: 'Goods Way, London N1C 4AB',
  lat: 51.5347,
  lng: -0.1246,
  powerKw: 150,
};

describe('ChargerSchema', () => {
  it('accepts a charger', () => {
    expect(ChargerSchema.parse(charger)).toEqual(charger);
  });

  it.each([
    ['an id that is not a UUID', { id: 'LDN-01' }],
    ['an empty code', { code: '' }],
    ['a latitude above 90', { lat: 91 }],
    ['a longitude below -180', { lng: -181 }],
    ['zero power', { powerKw: 0 }],
  ])('rejects %s', (_case, change) => {
    expect(ChargerSchema.safeParse({ ...charger, ...change }).success).toBe(false);
  });
});
