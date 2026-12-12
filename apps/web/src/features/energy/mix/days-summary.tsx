import type { DayMix, Fuel } from '@ev/shared';
import type { ParseKeys } from 'i18next';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { FUEL_COLORS } from '@/shared/ui/fuel-colors';

import { CLEAN_FUEL_ORDER, mixSegments, OTHER_FUEL_ORDER } from './mix-shares';
import type { DayNames } from './use-day-names';

/** Each day's bar starts to grow this long after the one above it, as in the design. */
const GROW_STEP_MS = 140;

const LEGEND: readonly { title: ParseKeys; fuels: readonly Fuel[] }[] = [
  { title: 'mix.summary.clean', fuels: CLEAN_FUEL_ORDER },
  { title: 'mix.summary.other', fuels: OTHER_FUEL_ORDER },
];

/**
 * „Podsumowanie 3 dni”: the three days' mixes as stacked bars, clean fuels on the left, so the days
 * compare at a glance. A day's row shows it in the card above. The bars are pictures only; the
 * table next to them gives every number to screen readers.
 */
export function DaysSummary({
  days,
  names,
  selected,
  onSelect,
}: {
  days: readonly DayMix[];
  names: readonly DayNames[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-[1_1_520px] flex-col gap-3.5 rounded-2xl border border-line bg-surface p-6"
    >
      <div>
        <h2 id={headingId} className="font-display text-[22px] font-semibold">
          {t('mix.summary.title')}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{t('mix.summary.lead')}</p>
      </div>

      {days.map((day, index) => {
        const dayNames = names[index];
        const clean = day.cleanShare === null ? '—' : format.percent(day.cleanShare);
        return (
          dayNames && (
            <button
              key={day.date}
              type="button"
              aria-pressed={index === selected}
              aria-label={t('mix.summary.day', {
                day: dayNames.relative,
                date: dayNames.short,
                clean,
              })}
              onClick={() => onSelect(index)}
              className="grid w-full grid-cols-[96px_minmax(0,1fr)_64px] items-center gap-3.5 rounded-xl border border-transparent px-2.5 py-2 text-left transition-colors aria-pressed:border-ink aria-pressed:bg-chip"
            >
              <span className="text-sm font-semibold">{dayNames.short}</span>
              <span
                aria-hidden="true"
                className="flex h-6.5 origin-left animate-grow overflow-hidden rounded-lg bg-chip"
                style={{ animationDelay: `${index * GROW_STEP_MS}ms` }}
              >
                {mixSegments(day.fuels).map(({ fuel, share }) => (
                  <span
                    key={fuel}
                    style={{ width: `${share}%`, backgroundColor: FUEL_COLORS[fuel] }}
                  />
                ))}
              </span>
              <span className="text-right font-bold text-clean tabular-nums">{clean}</span>
            </button>
          )
        );
      })}

      <div aria-hidden="true" className="mt-1 flex flex-col gap-2 text-[13px]">
        {LEGEND.map(({ title, fuels }) => (
          <div key={title} className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
            <span className="w-[82px] font-semibold">{t(title)}</span>
            {fuels.map((fuel) => (
              <span key={fuel} className="flex items-center gap-1.5">
                <span
                  className="size-2.5 rounded-[3px]"
                  style={{ backgroundColor: FUEL_COLORS[fuel] }}
                />
                {t(`fuels.${fuel}`)}
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
