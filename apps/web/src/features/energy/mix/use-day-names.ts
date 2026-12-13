import type { DayMix } from '@ev/shared';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';

const RELATIVE_DAYS = ['mix.days.today', 'mix.days.tomorrow', 'mix.days.dayAfter'] as const;

export interface DayNames {
  relative: string;
  long: string;
  short: string;
  sentence: string;
}

export function useDayNames(days: readonly DayMix[]): DayNames[] {
  const { t } = useTranslation();
  const format = useFormat();

  return days.map(({ date }, index) => {
    const key = RELATIVE_DAYS[index];
    const weekday = format.day(date, { weekday: 'long' });
    const relative = key ? t(key) : weekday;
    return {
      relative,
      long: format.day(date, { weekday: 'long', day: 'numeric', month: 'long' }),
      short: format.day(date, { weekday: 'short', day: 'numeric', month: 'numeric' }),
      sentence: t('mix.cleanest.day', {
        day: relative,
        weekday,
        date: format.day(date, { day: 'numeric', month: 'long' }),
      }),
    };
  });
}
