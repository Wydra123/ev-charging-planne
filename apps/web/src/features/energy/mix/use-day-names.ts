import type { DayMix } from '@ev/shared';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';

// The API sends today, tomorrow and the day after in the UK, in that order, so a day is named by
// its place in the list.
const RELATIVE_DAYS = ['mix.days.today', 'mix.days.tomorrow', 'mix.days.dayAfter'] as const;

export interface DayNames {
  /** „Dziś”, „Jutro”, „Pojutrze”. */
  relative: string;
  /** „środa, 9 grudnia”. */
  long: string;
  /** „śr., 9.12”. */
  short: string;
  /** „Jutro, czwartek 10 grudnia”, the start of a sentence. */
  sentence: string;
}

/** Names of the mix's days in the current language. */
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
