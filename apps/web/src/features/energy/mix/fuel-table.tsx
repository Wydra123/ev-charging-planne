import type { DayMix } from '@ev/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';
import { FUEL_COLORS } from '@/shared/ui/fuel-colors';

import { forecastEnd } from './intraday-bars';
import { MIX_FUEL_ORDER } from './mix-shares';
import type { DayNames } from './use-day-names';

const ONE_DECIMAL = { minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;
const UK_TIME = { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' } as const;
const CELL = 'border-b border-line px-3 py-2.25 text-right';

/**
 * „Średni udział źródeł (%)”: every fuel's average share per day, with the clean share at the
 * bottom and the cleanest day's column tinted. A day the forecast covers in part gets an asterisk
 * and a note under the table, as in the design.
 */
export function FuelTable({
  days,
  names,
  cleanestDate,
}: {
  days: readonly DayMix[];
  names: readonly DayNames[];
  cleanestDate: string | null;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const headingId = useId();
  const partial = (day: DayMix) => day.slotsAvailable > 0 && !day.isComplete;
  const tint = (day: DayMix) => day.date === cleanestDate && 'bg-cta-tint';
  const value = (day: DayMix, share: number | undefined) =>
    day.cleanShare === null ? '—' : format.number(share ?? 0, ONE_DECIMAL);

  return (
    <section
      aria-labelledby={headingId}
      className="min-w-0 flex-[1_1_440px] overflow-x-auto rounded-2xl border border-line bg-surface p-6"
    >
      <h2 id={headingId} className="mb-3 font-display text-[22px] font-semibold">
        {t('mix.table.title')}
      </h2>
      <table
        aria-labelledby={headingId}
        className="w-full border-separate border-spacing-0 text-sm tabular-nums"
      >
        <thead className="text-xs font-semibold tracking-[0.04em] uppercase">
          <tr>
            <th scope="col" className={cn(CELL, 'w-[31%] text-left')}>
              {t('mix.table.source')}
            </th>
            {days.map((day, index) => (
              <th key={day.date} scope="col" className={cn(CELL, 'w-[23%]', tint(day))}>
                {t('mix.table.column', {
                  day: names[index]?.relative,
                  date: format.day(day.date, { day: 'numeric', month: 'numeric' }),
                })}
                {partial(day) && '*'}
                {day.date === cleanestDate && (
                  <span className="sr-only"> ({t('mix.table.cleanest')})</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {MIX_FUEL_ORDER.map((fuel) => (
            <tr key={fuel}>
              <th scope="row" className={cn(CELL, 'text-left font-medium')}>
                <span
                  aria-hidden="true"
                  className="mr-2 inline-block size-2.5 rounded-[3px]"
                  style={{ backgroundColor: FUEL_COLORS[fuel] }}
                />
                {t(`fuels.${fuel}`)}
              </th>
              {days.map((day) => (
                <td key={day.date} className={cn(CELL, tint(day))}>
                  {value(day, day.fuels[fuel])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot className="font-bold">
          <tr>
            <th scope="row" className={cn(CELL, 'border-b-0 text-left')}>
              {t('mix.table.clean')}
            </th>
            {days.map((day) => (
              <td key={day.date} className={cn(CELL, 'border-b-0', tint(day))}>
                {value(day, day.cleanShare ?? undefined)}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
      {days.map((day, index) => {
        if (!partial(day)) {
          return null;
        }
        const end = forecastEnd(day);
        const slots = {
          day: names[index]?.relative,
          available: day.slotsAvailable,
          expected: day.slotsExpected,
        };
        return (
          <p key={day.date} className="mt-3 text-[13px] text-muted-foreground">
            {'* '}
            {end
              ? t('mix.table.partial', { ...slots, time: format.dateTime(end, UK_TIME) })
              : t('mix.table.partialGaps', slots)}
          </p>
        );
      })}
    </section>
  );
}
