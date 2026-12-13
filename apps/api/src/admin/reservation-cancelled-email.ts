import { reservationNumber } from '@ev/shared';

import { shortWhen, UK_FORMAT } from '../mail/email-style';
import type { MailMessage } from '../mail/mailer';
import { noticeEmail } from '../mail/notice-email';

export interface ReservationCancelledEmailInput {
  firstName: string;
  reservationId: string;
  start: Date;
  end: Date;
  charger: { code: string; name: string; city: string };
  appUrl: string;
}

export function reservationCancelledEmail(
  input: ReservationCancelledEmailInput,
): Omit<MailMessage, 'to'> {
  const range = `${UK_FORMAT.time.format(input.start)}–${UK_FORMAT.time.format(input.end)}`;
  return noticeEmail({
    subject: `Rezerwacja anulowana · ${input.charger.code}, ${shortWhen(input.start)}`,
    badge: 'Rezerwacja anulowana',
    heading: `Cześć ${input.firstName}, Twoja rezerwacja została anulowana`,
    paragraphs: [
      'Administrator anulował Twoją rezerwację ładowarki. Nie liczy się ona jako nieobecność.',
      'Możesz zarezerwować inny termin albo inną ładowarkę.',
    ],
    details: [
      { label: 'Termin', value: `${range}, ${UK_FORMAT.longDay.format(input.start)} (czas UK)` },
      {
        label: 'Ładowarka',
        value: `${input.charger.city} · ${input.charger.name} (${input.charger.code})`,
      },
      { label: 'Numer rezerwacji', value: reservationNumber(input.reservationId), mono: true },
    ],
    action: {
      href: `${input.appUrl.replace(/\/+$/, '')}/reservations/new`,
      label: 'Zarezerwuj inny termin',
    },
  });
}
