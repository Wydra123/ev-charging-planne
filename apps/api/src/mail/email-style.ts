import { UK_TIME_ZONE } from '../energy/domain/uk-day-ranges';

// E-mails are in Polish, like the design: accounts have no language yet, and the app starts in
// Polish (D-191). Times are UK times, as everywhere in the app.
const LOCALE = 'pl-PL';

/** Formats of UK times in e-mails: „07:00”, „piątek, 11 grudnia”, „pt.”, „11.12”. */
export const UK_FORMAT = {
  time: new Intl.DateTimeFormat(LOCALE, {
    timeZone: UK_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
  }),
  longDay: new Intl.DateTimeFormat(LOCALE, {
    timeZone: UK_TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }),
  shortWeekday: new Intl.DateTimeFormat(LOCALE, { timeZone: UK_TIME_ZONE, weekday: 'short' }),
  dayMonth: new Intl.DateTimeFormat(LOCALE, {
    timeZone: UK_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
  }),
  decimal: new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 }),
};

/** „pt 11.12, 07:00”, for subjects. */
export function shortWhen(at: Date): string {
  const weekday = UK_FORMAT.shortWeekday.format(at).replace(/\.$/, '');
  return `${weekday} ${UK_FORMAT.dayMonth.format(at)}, ${UK_FORMAT.time.format(at)}`;
}

// The design's light palette; e-mail clients ignore CSS variables and most of <style>.
export const COLOR = {
  page: '#E9E7E0',
  card: '#FFFFFF',
  soft: '#F5F4EF',
  ink: '#15171C',
  muted: '#5B5E66',
  line: '#E2DFD6',
  field: '#D5D1C7',
  clean: '#0B7A64',
  cleanBg: '#E3F4EE',
  cleanBorder: '#B9E3D6',
  track: '#CFE9E0',
  cta: '#D4F75A',
  warnBg: '#FFF0D2',
  warnInk: '#7A4A00',
  logo: ['#2F5F56', '#2F9C85', '#D4F75A', '#2F9C85', '#2F5F56'],
};
export const FONT = "Geist, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
export const DISPLAY_FONT =
  "'Bricolage Grotesque', Geist, -apple-system, 'Segoe UI', Arial, sans-serif";
export const MONO_FONT = "'Geist Mono', ui-monospace, Menlo, Consolas, monospace";

/** The logo's five bars, as in the design's header. */
export function logoHtml(): string {
  return COLOR.logo
    .map(
      (color, index) =>
        `<span style="display:inline-block;width:4px;height:${[8, 12, 18, 13, 9][index] ?? 8}px;margin-right:2px;border-radius:2px;background:${color};vertical-align:bottom"></span>`,
    )
    .join('');
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
