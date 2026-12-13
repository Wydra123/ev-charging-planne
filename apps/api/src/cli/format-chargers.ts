import type { Charger } from '@ev/shared';
import Table from 'cli-table3';
import type { Colors } from 'picocolors/types';

export function formatChargers(chargers: Charger[], colors: Colors): string {
  if (chargers.length === 0) {
    return colors.dim('No chargers.');
  }

  const table = new Table({
    head: ['Code', 'Name', 'City', 'Address', 'Power'].map((title) => colors.bold(title)),
    colAligns: ['left', 'left', 'left', 'left', 'right'],
    chars: { mid: '', 'left-mid': '', 'mid-mid': '', 'right-mid': '' },
    style: { head: [], border: [] },
  });
  table.push(
    ...chargers.map((charger) => [
      colors.bold(charger.code),
      charger.name,
      charger.city,
      charger.address,
      `${charger.powerKw} kW`,
    ]),
  );
  return table.toString();
}
