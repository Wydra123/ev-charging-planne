import type { Fuel } from '@ev/shared';

/**
 * Fuel colours, the same in every theme and mode so a chart always reads the same (D-40, D-147).
 * Values from docs/design/tokens.css (--fuel-*). Plain hex rather than CSS variables: Recharts
 * puts colours into SVG attributes, where var() is not reliable in every browser.
 */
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
