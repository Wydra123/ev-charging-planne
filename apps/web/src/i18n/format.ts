import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { isLanguage, type Language } from './detect-language';

const INTL_LOCALES: Record<Language, string> = { pl: 'pl-PL', en: 'en-GB' };

export function createFormat(language: Language) {
  const locale = INTL_LOCALES[language];
  const zonedFormats = new Map<string, Intl.DateTimeFormat>();
  const dateFormat = (options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => {
    if (!options.timeZone) {
      return new Intl.DateTimeFormat(locale, options);
    }
    const key = JSON.stringify(options);
    let format = zonedFormats.get(key);
    if (!format) {
      format = new Intl.DateTimeFormat(locale, options);
      zonedFormats.set(key, format);
    }
    return format;
  };

  return {
    number(value: number, options?: Intl.NumberFormatOptions): string {
      return new Intl.NumberFormat(locale, options).format(value);
    },
    percent(value: number, fractionDigits = 1): string {
      return new Intl.NumberFormat(locale, {
        style: 'percent',
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
      }).format(value / 100);
    },
    dateTime(instant: Date | string, options: Intl.DateTimeFormatOptions): string {
      return dateFormat(options).format(new Date(instant));
    },
    day(date: string, options: Omit<Intl.DateTimeFormatOptions, 'timeZone'>): string {
      return dateFormat({ ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
    },
    dayRange(
      from: string,
      to: string,
      options: Omit<Intl.DateTimeFormatOptions, 'timeZone'>,
    ): string {
      return dateFormat({ ...options, timeZone: 'UTC' }).formatRange(
        new Date(`${from}T00:00:00Z`),
        new Date(`${to}T00:00:00Z`),
      );
    },
  };
}

export type Format = ReturnType<typeof createFormat>;

export function useFormat(): Format {
  const { i18n } = useTranslation();
  const language = isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'pl';
  return useMemo(() => createFormat(language), [language]);
}
