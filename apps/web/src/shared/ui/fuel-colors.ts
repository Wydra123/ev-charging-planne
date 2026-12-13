import type { Fuel } from '@ev/shared';

export const FUEL_COLORS: Readonly<Record<Fuel, string>> = {
  wind: '#2456E6',
  nuclear: '#7A5AF0',
  biomass: '#138A72',
  hydro: '#4BB3E6',
  solar: '#F2C14E',
  gas: '#E0702F',
  imports: '#B3A89B',
  other: '#D9D2C7',
  coal: '#5A4A3E',
};
