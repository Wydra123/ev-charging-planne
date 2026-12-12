import { CHECK_IN_WINDOW_MIN, reservationNumber } from '@ev/shared';

import { UK_TIME_ZONE } from '../energy/domain/uk-day-ranges';
import type { MailMessage } from '../mail/mailer';

/** What the reminder of one reservation says (design `Email`). */
export interface ReminderEmailInput {
  firstName: string;
  reservationId: string;
  start: Date;
  end: Date;
  /** How long before the start the reminder was due, in minutes: the lead it was scheduled with. */
  leadMin: number;
  charger: { code: string; name: string; city: string; powerKw: number };
  /** Average clean share of the reservation's time in the forecast, 0–100; left out when unknown. */
  cleanShare: number | undefined;
  /** Origin of the web app, for the links, e.g. `https://ev.example.com`. */
  appUrl: string;
}

// E-mails are in Polish, like the design: accounts have no language yet, and the app starts in
// Polish (D-191). Times are UK times, as everywhere in the app.
const LOCALE = 'pl-PL';
const time = new Intl.DateTimeFormat(LOCALE, {
  timeZone: UK_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
});
const longDay = new Intl.DateTimeFormat(LOCALE, {
  timeZone: UK_TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const shortWeekday = new Intl.DateTimeFormat(LOCALE, { timeZone: UK_TIME_ZONE, weekday: 'short' });
const dayMonth = new Intl.DateTimeFormat(LOCALE, {
  timeZone: UK_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
});
const decimal = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

// The design's light palette; e-mail clients ignore CSS variables and most of <style>.
const COLOR = {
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
const FONT = "Geist, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const DISPLAY_FONT = "'Bricolage Grotesque', Geist, -apple-system, 'Segoe UI', Arial, sans-serif";
const MONO_FONT = "'Geist Mono', ui-monospace, Menlo, Consolas, monospace";

/**
 * The reminder e-mail of a reservation (design `Email`), as HTML and as plain text (D-191), with
 * when to confirm arrival (D-149). Every value from the database is escaped: the first name is
 * whatever the visitor typed.
 */
export function reminderEmail(input: ReminderEmailInput): Omit<MailMessage, 'to'> {
  const start = time.format(input.start);
  const range = `${start}–${time.format(input.end)}`;
  const day = longDay.format(input.start);
  const inTime = durationIn(input.leadMin);
  const subject =
    `Za ${inTime} ładowanie · ${input.charger.code}, ` +
    `${shortWeekday.format(input.start).replace(/\.$/, '')} ${dayMonth.format(input.start)}, ${start}`;
  const charger = `${input.charger.city} · ${input.charger.name}`;
  const chargerDetails = `${input.charger.code}, ${decimal.format(input.charger.powerKw)} kW`;
  const hours = `${decimal.format((input.end.getTime() - input.start.getTime()) / HOUR_MS)} h`;
  const number = reservationNumber(input.reservationId);
  const share = input.cleanShare === undefined ? undefined : Math.round(input.cleanShare);
  const appUrl = input.appUrl.replace(/\/+$/, '');
  const reservationsUrl = `${appUrl}/reservations`;
  const accountUrl = `${appUrl}/account`;
  const checkInUrl = `${appUrl}/reservations/${input.reservationId}/check-in`;
  // Arrival is confirmed from 15 min before the start to 15 min after it (D-149).
  const checkInFrom = time.format(input.start.getTime() - CHECK_IN_WINDOW_MIN * MINUTE_MS);
  const checkInTo = time.format(input.start.getTime() + CHECK_IN_WINDOW_MIN * MINUTE_MS);
  const checkInWhen = `między ${checkInFrom} a ${checkInTo}`;
  const noShow = 'Bez potwierdzenia rezerwacja przepadnie i ładowarka wróci do puli.';
  const heading = `Cześć ${input.firstName}, Twoje ładowanie zaczyna się o ${start}`;
  const why = `Dostajesz tę wiadomość, bo w Moim koncie masz włączone przypomnienia (${leadLabel(input.leadMin)} przed startem).`;

  const text = [
    `Za ${inTime} ładowanie`,
    '',
    `${heading}.`,
    'Ładowarka czeka na Ciebie. Poniżej najważniejsze szczegóły.',
    '',
    `Termin: ${range}, ${day} (czas UK)`,
    `Ładowarka: ${charger} (${chargerDetails})`,
    `Czas trwania: ${hours}`,
    `Numer rezerwacji: ${number}`,
    ...(share === undefined
      ? []
      : [`Czysta energia w Twoim oknie: ${share}% (prognoza Carbon Intensity API)`]),
    '',
    `Na miejscu potwierdź przybycie w aplikacji — ${checkInWhen}: ${checkInUrl}`,
    noShow,
    '',
    `Zobacz rezerwację: ${reservationsUrl}`,
    `Nie dasz rady? Anuluj rezerwację, zanim się zacznie — ładowarka wróci do puli: ${reservationsUrl}`,
    '',
    why,
    `Zmień albo wyłącz przypomnienia: ${accountUrl}`,
    'EV Charging Planner · czas UK (Europe/London)',
    '',
  ].join('\n');

  const e = escapeHtml;
  const detailRow = (label: string, value: string, last = false) => {
    const border = last ? '' : `border-bottom:1px solid ${COLOR.line};`;
    return (
      `<tr><td style="padding:12px 16px 12px 0;${border}color:${COLOR.muted};font-size:14px;white-space:nowrap;vertical-align:top">${e(label)}</td>` +
      `<td style="padding:12px 0;${border}font-weight:600">${value}</td></tr>`
    );
  };
  const logo = COLOR.logo
    .map(
      (color, index) =>
        `<span style="display:inline-block;width:4px;height:${[8, 12, 18, 13, 9][index] ?? 8}px;margin-right:2px;border-radius:2px;background:${color};vertical-align:bottom"></span>`,
    )
    .join('');
  const button = (href: string, label: string, primary: boolean) =>
    `<a href="${e(href)}" style="display:inline-block;box-sizing:border-box;min-width:200px;margin:0 10px 10px 0;padding:14px 18px;border-radius:12px;text-align:center;text-decoration:none;font-weight:${primary ? 700 : 600};${
      primary
        ? `background:${COLOR.ink};color:#FFFFFF;border:1px solid ${COLOR.ink}`
        : `background:${COLOR.card};color:${COLOR.ink};border:1px solid ${COLOR.field}`
    }">${e(label)}</a>`;
  const cleanBlock =
    share === undefined
      ? ''
      : `<tr><td style="padding:12px 28px 0">
<div style="padding:16px 18px;border-radius:14px;border:1px solid ${COLOR.cleanBorder};background:${COLOR.cleanBg}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-weight:600">Czysta energia w Twoim oknie</td>
<td align="right" style="font-family:${DISPLAY_FONT};font-size:26px;font-weight:700;color:${COLOR.clean}">${share}%</td>
</tr></table>
<div style="margin-top:10px;height:8px;border-radius:999px;background:${COLOR.track};overflow:hidden"><div style="width:${Math.min(100, Math.max(0, share))}%;height:8px;border-radius:999px;background:${COLOR.clean}"></div></div>
<p style="margin:8px 0 0;font-size:13px;color:${COLOR.muted}">Prognoza Carbon Intensity API dla ${e(range)}.</p>
</div>
</td></tr>`;

  const html = `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${e(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${COLOR.page}">
<div style="display:none;max-height:0;overflow:hidden">${e(`${range}, ${day} · ${charger}`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR.page}">
<tr><td align="center" style="padding:32px 12px 48px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;border-collapse:separate;background:${COLOR.card};border:1px solid ${COLOR.line};border-radius:18px;overflow:hidden;font-family:${FONT};font-size:16px;line-height:1.5;color:${COLOR.ink}">
<tr><td style="padding:18px 28px;background:${COLOR.ink};color:#FFFFFF">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-family:${DISPLAY_FONT};font-size:17px;font-weight:600;color:#FFFFFF">${logo}&nbsp; EV Charging Planner</td>
<td align="right"><span style="display:inline-block;padding:3px 10px;border-radius:999px;background:${COLOR.cta};color:${COLOR.ink};font-size:12px;font-weight:700">Przypomnienie</span></td>
</tr></table>
</td></tr>
<tr><td style="padding:28px 28px 8px">
<p style="margin:0;font-family:${MONO_FONT};font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:${COLOR.muted}">Za ${e(inTime)}</p>
<h1 style="margin:6px 0 0;font-family:${DISPLAY_FONT};font-size:30px;line-height:1.15;font-weight:600">${e(heading)}</h1>
<p style="margin:10px 0 0;color:${COLOR.muted}">Ładowarka czeka na Ciebie. Poniżej najważniejsze szczegóły.</p>
</td></tr>
<tr><td style="padding:20px 28px 0">
<div style="padding:18px 20px;border-radius:14px;background:${COLOR.soft}">
<span style="font-family:${DISPLAY_FONT};font-size:40px;line-height:1.05;font-weight:600;white-space:nowrap">${e(range)}</span>&nbsp;
<span style="font-weight:600;white-space:nowrap">${e(day)} · czas UK</span>
</div>
</td></tr>
<tr><td style="padding:8px 28px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${detailRow('Ładowarka', `${e(charger)} <span style="font-weight:400;color:${COLOR.muted}">(${e(chargerDetails)})</span>`)}
${detailRow('Czas trwania', e(hours))}
${detailRow('Numer rezerwacji', `<span style="font-family:${MONO_FONT};font-weight:500">${e(number)}</span>`, true)}
</table>
</td></tr>
${cleanBlock}
<tr><td style="padding:12px 28px 0">
<div style="padding:14px 18px;border-radius:14px;background:${COLOR.warnBg};color:${COLOR.warnInk};font-size:14px">
Na miejscu <a href="${e(checkInUrl)}" style="color:${COLOR.warnInk};font-weight:700">potwierdź przybycie w aplikacji</a> — ${e(checkInWhen)}. ${e(noShow)}
</div>
</td></tr>
<tr><td style="padding:24px 18px 0 28px">
${button(reservationsUrl, 'Zobacz rezerwację', true)}${button(reservationsUrl, 'Dodaj do kalendarza', false)}
</td></tr>
<tr><td style="padding:0 28px 24px;font-size:14px;color:${COLOR.muted}">
Nie dasz rady? <a href="${e(reservationsUrl)}" style="color:${COLOR.ink};font-weight:600">Anuluj rezerwację</a>, zanim się zacznie — ładowarka wróci do puli.
</td></tr>
<tr><td style="padding:18px 28px 22px;background:${COLOR.soft};border-top:1px solid ${COLOR.line};font-size:13px;color:${COLOR.muted}">
<p style="margin:0">${e(why)} <a href="${e(accountUrl)}" style="color:${COLOR.ink};font-weight:600">Zmień albo wyłącz przypomnienia</a>.</p>
<p style="margin:8px 0 0">EV Charging Planner · czas UK (Europe/London)</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;

  return { subject, html, text };
}

/** „30 minut”, „1 godzinę”, „2 godziny”, „24 godziny” — after „za”. */
function durationIn(minutes: number): string {
  if (minutes % 60 !== 0) {
    return `${minutes} ${polishPlural(minutes, 'minutę', 'minuty', 'minut')}`;
  }
  const hours = minutes / 60;
  return `${hours} ${polishPlural(hours, 'godzinę', 'godziny', 'godzin')}`;
}

/** The lead as the account names it: „30 min”, „1 h”, „24 h”. */
function leadLabel(minutes: number): string {
  return minutes % 60 === 0 ? `${minutes / 60} h` : `${minutes} min`;
}

/** Polish plural forms: 1 godzinę, 2–4 (but not 12–14) godziny, otherwise godzin. */
function polishPlural(count: number, one: string, few: string, many: string): string {
  if (count === 1) {
    return one;
  }
  const lastDigit = count % 10;
  const lastTwo = count % 100;
  return lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
