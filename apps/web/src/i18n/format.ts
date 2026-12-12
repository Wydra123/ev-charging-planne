import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { isLanguage, type Language } from './detect-language';

// British English rather than en-US: 24-hour times and day-month dates, as UK drivers expect.
const INTL_LOCALES: Record<Language, string> = { pl: 'pl-PL', en: 'en-GB' };

/** Number and date formatting in the given language (D-161), on top of the built-in Intl. */
export function createFormat(language: Language) {
  const locale = INTL_LOCALES[language];
  // Building an Intl formatter is slow, and calendars ask for the same ones many times a render.
  // Only formatters with a fixed zone are kept: one without takes the device's zone when built.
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
    /** A share as the API sends it, 0–100: 59.4 → „59,4%” in Polish, “59.4%” in English. */
    percent(value: number, fractionDigits = 1): string {
      return new Intl.NumberFormat(locale, {
        style: 'percent',
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
      }).format(value / 100);
    },
    /**
     * An instant (a Date or ISO 8601 from the API) in the visitor's time zone, or in the one given,
     * e.g. `{ timeZone: 'Europe/London' }` for the times of the UK grid.
     */
    dateTime(instant: Date | string, options: Intl.DateTimeFormatOptions): string {
      return dateFormat(options).format(new Date(instant));
    },
    /**
     * A calendar day as the API sends it (`2026-12-09`, a day in the UK), the same in every time
     * zone: written at midnight UTC and read back in UTC, so it never slips to a neighbour day.
     */
    day(date: string, options: Omit<Intl.DateTimeFormatOptions, 'timeZone'>): string {
      return dateFormat({ ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
    },
    /** Two calendar days as a range, „7–13 grudnia 2026”, read like `day` so neither slips. */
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

/** Formatting in the current language; components re-render when the language changes. */
export function useFormat(): Format {
  const { i18n } = useTranslation();
  const language = isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'pl';
  return useMemo(() => createFormat(language), [language]);
}
