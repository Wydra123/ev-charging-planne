import type { DayMix } from '@ev/shared';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';
import { Badge } from '@/shared/ui/badge';

import { FuelList } from './fuel-list';
import type { ShareScale } from './intraday-bars';
import { IntradayChart } from './intraday-chart';
import { MixDonut } from './mix-donut';
import { CLEAN_FUEL_ORDER, fuelShares, OTHER_FUEL_ORDER, sumShares } from './mix-shares';
import type { DayNames } from './use-day-names';

/**
 * One day of the mix: the donut, the clean share with its badges, the fuels by side and the clean
 * share through the day, drawn on the scale all the days share.
 */
export function DayMixPanel({
  day,
  names,
  cleanest,
  scale,
}: {
  day: DayMix;
  names: DayNames;
  cleanest: boolean;
  scale: ShareScale;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const slots = { available: day.slotsAvailable, expected: day.slotsExpected };
  const otherShares = fuelShares(day.fuels, OTHER_FUEL_ORDER);

  return (
    <article className="flex flex-wrap gap-x-10 gap-y-7">
      <div className="mx-auto flex min-w-0 flex-[0_1_280px] flex-col items-center gap-3 text-center">
        <MixDonut day={day} />
        <div>
          <h2 className="font-display text-[22px] font-semibold">
            {t('mix.day.heading', { day: names.relative, date: names.short })}
          </h2>
          <p className="mt-1 font-display text-[56px] leading-none font-bold tracking-[-0.03em] text-clean">
            {day.cleanShare === null ? '—' : format.percent(day.cleanShare)}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {day.cleanShare === null ? t('mix.day.noData') : t('mix.day.cleanShare')}
          </p>
        </div>
        {(cleanest || !day.isComplete) && (
          <div className="flex flex-wrap justify-center gap-2">
            {cleanest && <Badge>{t('mix.day.cleanestBadge')}</Badge>}
            {!day.isComplete && <Badge variant="warn">{t('mix.day.incompleteBadge')}</Badge>}
          </div>
        )}
        <p
          className={cn(
            'font-mono text-xs',
            day.isComplete ? 'text-muted-foreground' : 'text-warn-ink',
          )}
        >
          {day.isComplete ? t('mix.day.slotsFull', slots) : t('mix.day.slotsPartial', slots)}
        </p>
      </div>

      <div className="flex min-w-0 flex-[1_1_460px] flex-col gap-6">
        {day.cleanShare === null ? (
          <p className="text-muted-foreground">{t('mix.day.noDataNote')}</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-x-8 gap-y-5">
              <FuelList
                title="mix.day.clean"
                tone="clean"
                total={day.cleanShare}
                shares={fuelShares(day.fuels, CLEAN_FUEL_ORDER)}
              />
              <FuelList
                title="mix.day.other"
                tone="fossil"
                total={sumShares(otherShares)}
                shares={otherShares}
              />
            </div>
            <IntradayChart day={day} scale={scale} />
          </>
        )}
      </div>
    </article>
  );
}
