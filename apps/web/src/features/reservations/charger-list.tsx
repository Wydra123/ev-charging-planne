import type { Charger } from '@ev/shared';
import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

/** How many chargers the list shows until „Pokaż wszystkie”: the design's three. */
const VISIBLE_CHARGERS = 3;

/**
 * The chargers as radio cards: the first three in the API's order (or the nearest three, once the
 * visitor's location is known, with distances and „Najbliżej Ciebie”, D-188), the picked one if it
 * is further down, and all of them on request.
 */
export function ChargerList({
  chargers,
  selectedId,
  field,
  invalid,
  km,
  nearestId,
}: {
  chargers: readonly Charger[];
  selectedId: string;
  field: UseFormRegisterReturn<'chargerId'>;
  invalid: boolean;
  /** Distances by charger id when the list is sorted from the visitor's location. */
  km?: ReadonlyMap<string, number>;
  nearestId?: string;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const listId = useId();
  const [showAll, setShowAll] = useState(false);

  const first = chargers.slice(0, VISIBLE_CHARGERS);
  const selected = chargers.find((charger) => charger.id === selectedId);
  const selectedFurther = selected !== undefined && !first.includes(selected);
  const shown = showAll ? chargers : selectedFurther ? [...first, selected] : first;

  const total = chargers.length;
  const near = km ? 'Nearest' : '';
  const count = showAll
    ? t('reservation.charger.countAll', { total })
    : selectedFurther
      ? t(`reservation.charger.count${near}WithSelected`, { shown: first.length, total })
      : t(`reservation.charger.count${near}`, { shown: first.length, total });

  return (
    <>
      <div id={listId} className="flex flex-col gap-2">
        {shown.map((charger) => (
          <label
            key={charger.id}
            className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-line px-3.5 py-2 has-checked:border-ink has-checked:shadow-[inset_0_0_0_1px_var(--ink)]"
          >
            <input
              type="radio"
              value={charger.id}
              checked={charger.id === selectedId}
              aria-invalid={invalid || undefined}
              className="size-4.5 shrink-0 accent-ink"
              {...field}
            />
            <span className="min-w-0 flex-auto">
              <span className="block font-semibold">
                {t('reservation.charger.name', { city: charger.city, name: charger.name })}
              </span>
              <span className="block text-[13px] text-muted-foreground">
                {t('reservation.charger.details', {
                  code: charger.code,
                  power: format.number(charger.powerKw),
                })}
              </span>
            </span>
            {km?.has(charger.id) && (
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="rounded-full bg-chip px-2 py-px font-mono text-xs font-semibold whitespace-nowrap">
                  {t('reservation.charger.km', {
                    km: format.number(Math.round(km.get(charger.id) ?? 0)),
                  })}
                </span>
                {charger.id === nearestId && (
                  <span className="rounded-full bg-ring px-2 py-px text-xs font-bold whitespace-nowrap text-white">
                    {t('reservation.charger.nearest')}
                  </span>
                )}
              </span>
            )}
          </label>
        ))}
      </div>
      {total > VISIBLE_CHARGERS && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <span aria-live="polite" className="text-[13px] text-muted-foreground">
            {count}
          </span>
          <button
            type="button"
            aria-expanded={showAll}
            aria-controls={listId}
            onClick={() => setShowAll(!showAll)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold"
          >
            {showAll
              ? t('reservation.charger.collapse')
              : t('reservation.charger.showAll', { total })}
            <ChevronDown
              aria-hidden
              className={cn('size-4 transition-transform', showAll && 'rotate-180')}
            />
          </button>
        </div>
      )}
    </>
  );
}
