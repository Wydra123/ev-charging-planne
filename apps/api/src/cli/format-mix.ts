import { CLEAN_FUELS, type EnergyMixResponse, type Fuel, FUELS } from '@ev/shared';
import Table from 'cli-table3';
import type { Colors } from 'picocolors/types';

const FUEL_LABELS: Record<Fuel, string> = {
  biomass: 'Biomass',
  coal: 'Coal',
  imports: 'Imports',
  gas: 'Gas',
  nuclear: 'Nuclear',
  other: 'Other',
  hydro: 'Hydro',
  solar: 'Solar',
  wind: 'Wind',
};

const CLEAN = new Set<Fuel>(CLEAN_FUELS);
const NO_DATA = '—';

/**
 * Renders the energy mix as a table: one column per UK day, one row per fuel, with the clean share
 * on top. Marks the cleanest day (★) and days with incomplete data (⚠).
 *
 * @param colors picocolors instance; tests pass `createColors(false)` to compare plain text.
 */
export function formatMix(mix: EnergyMixResponse, colors: Colors): string {
  const percent = (value: number | null | undefined) =>
    value === null || value === undefined ? colors.dim(NO_DATA) : `${value.toFixed(1)} %`;

  const table = new Table({
    head: [
      '',
      ...mix.days.map((day) =>
        day.date === mix.cleanestDate ? colors.green(colors.bold(`${day.date} ★`)) : day.date,
      ),
    ],
    colAligns: ['left', 'right', 'right', 'right'],
    // No lines between rows, to keep the 11 rows readable in one screen.
    chars: { mid: '', 'left-mid': '', 'mid-mid': '', 'right-mid': '' },
    // Colors come from picocolors only, so they can be switched off in one place.
    style: { head: [], border: [] },
  });

  table.push(
    [colors.bold('Clean energy'), ...mix.days.map((day) => colors.bold(percent(day.cleanShare)))],
    ...FUELS.map((fuel) => [
      CLEAN.has(fuel) ? colors.green(FUEL_LABELS[fuel]) : FUEL_LABELS[fuel],
      ...mix.days.map((day) => percent(day.fuels[fuel])),
    ]),
    [
      'Half-hours',
      ...mix.days.map((day) => {
        const slots = `${day.slotsAvailable}/${day.slotsExpected}`;
        return day.isComplete ? slots : colors.yellow(`${slots} ⚠`);
      }),
    ],
  );

  const notes = [`Data from ${formatInstant(mix.generatedAt)} · clean = ${CLEAN_FUELS.join(', ')}`];
  if (mix.cleanestDate !== null) {
    notes.push(colors.green(`★ cleanest day: ${mix.cleanestDate}`));
  }
  if (mix.days.some((day) => !day.isComplete)) {
    notes.push(colors.yellow('⚠ incomplete data: averages use only the available half-hours'));
  }
  if (mix.stale) {
    notes.push(colors.yellow('⚠ the Carbon Intensity API is unavailable; showing cached data'));
  }

  return [table.toString(), ...notes].join('\n');
}

/** `2026-12-09T13:40:00.000Z` → `2026-12-09 13:40 UTC`. */
function formatInstant(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}
