import { describe, expect, it } from 'vitest';

import { type Charger, ChargerSchema, ChargerScreenSchema, ChargersQuerySchema } from './chargers';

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

describe('ChargersQuerySchema', () => {
  it('reads `near` as latitude and longitude', () => {
    expect(ChargersQuerySchema.parse({ near: '51.5074,-0.1278' })).toEqual({
      near: { lat: 51.5074, lng: -0.1278 },
    });
    expect(ChargersQuerySchema.parse({ near: '-90,180' })).toEqual({
      near: { lat: -90, lng: 180 },
    });
  });

  it('leaves `near` out when it is not given', () => {
    expect(ChargersQuerySchema.parse({})).toEqual({});
  });

  it.each([
    ['one number', '51.5'],
    ['spaces', '51.5, -0.1'],
    ['words', 'London'],
    ['three numbers', '1,2,3'],
    ['a latitude above 90', '90.5,0'],
    ['a longitude below -180', '0,-180.1'],
    ['an empty value', ''],
  ])('rejects %s', (_case, near) => {
    const result = ChargersQuerySchema.safeParse({ near });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path[0]).toBe('near');
  });
});

describe('ChargerScreenSchema', () => {
  const screen = {
    chargerCode: 'LDN-01',
    code: '0482',
    validUntil: '2027-01-10T08:55:00.000Z',
  };

  it('accepts a 4-digit code, leading zero included', () => {
    expect(ChargerScreenSchema.parse(screen)).toEqual(screen);
  });

  it.each(['482', '48210', '48a1'])('rejects the code %s', (code) => {
    expect(ChargerScreenSchema.safeParse({ ...screen, code }).success).toBe(false);
  });
});
