import {
  CHECK_IN_WINDOW_MIN,
  NO_SHOW_BLOCK_DAYS,
  NO_SHOW_LIMIT,
  NO_SHOW_PERIOD_DAYS,
  reservationNumber,
} from '@ev/shared';

import { shortWhen, UK_FORMAT } from '../mail/email-style';
import type { MailMessage } from '../mail/mailer';
import { noticeEmail } from '../mail/notice-email';

/** What the e-mail sent right after booking says (D-225). */
export interface ReservationBookedEmailInput {
  firstName: string;
  reservationId: string;
  start: Date;
  end: Date;
  charger: { code: string; name: string; city: string };
  /** Origin of the web app, for the link, e.g. `https://ev.example.com`. */
  appUrl: string;
}

const MINUTE_MS = 60 * 1000;

/**
 * Confirms a new reservation and says that arrival must be confirmed at the charger (D-149), when,
 * and what a no-show costs (D-198), in UK time. The link opens the confirmation page, which waits
 * for the window to open.
 */
export function reservationBookedEmail(
  input: ReservationBookedEmailInput,
): Omit<MailMessage, 'to'> {
  const { time, longDay } = UK_FORMAT;
  const range = `${time.format(input.start)}–${time.format(input.end)}`;
  const day = longDay.format(input.start);
  const checkInFrom = time.format(input.start.getTime() - CHECK_IN_WINDOW_MIN * MINUTE_MS);
  const checkInTo = time.format(input.start.getTime() + CHECK_IN_WINDOW_MIN * MINUTE_MS);
  return noticeEmail({
    subject: `Rezerwacja potwierdzona · ${input.charger.code}, ${shortWhen(input.start)}`,
    badge: 'Rezerwacja potwierdzona',
    heading: `Cześć ${input.firstName}, ładowarka jest zarezerwowana`,
    paragraphs: [
      `Pamiętaj: na miejscu potwierdź przybycie w aplikacji — ${day}, między ${checkInFrom} a ${checkInTo} czasu UK.`,
      'Bez potwierdzenia rezerwacja przepadnie i ładowarka wróci do puli. ' +
        `Po ${NO_SHOW_LIMIT} nieobecnościach w ${NO_SHOW_PERIOD_DAYS} dni nowe rezerwacje są blokowane na ${NO_SHOW_BLOCK_DAYS} dni.`,
      'Nie dasz rady? Anuluj rezerwację w aplikacji, zanim się zacznie.',
    ],
    details: [
      { label: 'Termin', value: `${range}, ${day} (czas UK)` },
      {
        label: 'Ładowarka',
        value: `${input.charger.city} · ${input.charger.name} (${input.charger.code})`,
      },
      { label: 'Numer rezerwacji', value: reservationNumber(input.reservationId), mono: true },
    ],
    action: {
      href: `${input.appUrl.replace(/\/+$/, '')}/reservations/${input.reservationId}/check-in`,
      label: 'Potwierdź przybycie na miejscu',
    },
  });
}
