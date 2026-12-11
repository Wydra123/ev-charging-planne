import type { Charger } from '@ev/shared';

/**
 * Sample chargers for development and the demo (R-BE-3). Real streets and coordinates near major
 * stations in different UK cities; the names are generic and do not refer to real operators.
 */
export const SAMPLE_CHARGERS: readonly Omit<Charger, 'id'>[] = [
  {
    code: 'LDN-01',
    name: 'King’s Cross Rapid',
    city: 'London',
    address: 'Goods Way, London N1C 4UR',
    lat: 51.5354,
    lng: -0.1245,
    powerKw: 150,
  },
  {
    code: 'MAN-01',
    name: 'Piccadilly Station',
    city: 'Manchester',
    address: 'Ducie Street, Manchester M1 2JW',
    lat: 53.4797,
    lng: -2.2297,
    powerKw: 50,
  },
  {
    code: 'BRS-01',
    name: 'Temple Meads',
    city: 'Bristol',
    address: 'Station Approach, Bristol BS1 6QF',
    lat: 51.4492,
    lng: -2.5813,
    powerKw: 22,
  },
  {
    code: 'EDI-01',
    name: 'Waverley Market Street',
    city: 'Edinburgh',
    address: 'Market Street, Edinburgh EH1 1BQ',
    lat: 55.9506,
    lng: -3.19,
    powerKw: 50,
  },
  {
    code: 'CDF-01',
    name: 'Central Square',
    city: 'Cardiff',
    address: 'Central Square, Cardiff CF10 1EP',
    lat: 51.4766,
    lng: -3.1781,
    powerKw: 7.4,
  },
];
