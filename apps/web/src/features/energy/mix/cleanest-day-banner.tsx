import type { DayMix } from '@ev/shared';
import { ArrowRight, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useFormat } from '@/i18n/format';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';

import type { DayNames } from './use-day-names';

/**
 * The cleanest of the three days at the top of the page, with a way to show it and to find a
 * charging window. When part of that day's forecast is missing, it says so (D-13): the average
 * covers only the hours the forecast reaches.
 */
export function CleanestDayBanner({
  day,
  names,
  onShow,
}: {
  day: DayMix & { cleanShare: number };
  names: DayNames;
  onShow: () => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();

  return (
    <section
      aria-label={t('mix.cleanest.label')}
      className="flex flex-wrap items-center gap-x-5 gap-y-3.5 rounded-xl border border-line bg-surface px-5 py-4.5"
    >
      <Badge size="lg" className="uppercase">
        {t('mix.cleanest.label')}
      </Badge>
      <p className="flex-[1_1_320px] text-lg">
        <strong>{names.sentence}</strong>
        {' — '}
        {t('mix.cleanest.share', { share: format.percent(day.cleanShare) })}
      </p>
      <Button variant="outline" size="sm" onClick={onShow}>
        {t('mix.cleanest.show')}
      </Button>
      <Button asChild variant="primary" size="sm" className="px-[18px] font-semibold">
        <Link to="/window">
          {t('mix.cleanest.findWindow')}
          <ArrowRight aria-hidden="true" className="size-[18px]" />
        </Link>
      </Button>
      {!day.isComplete && (
        <p className="flex basis-full items-start gap-2.5 rounded-lg bg-warn-bg px-4 py-3 text-sm text-warn-ink">
          <TriangleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
          {t('mix.cleanest.incomplete', {
            available: day.slotsAvailable,
            expected: day.slotsExpected,
          })}
        </p>
      )}
    </section>
  );
}
