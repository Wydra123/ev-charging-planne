import { type AdminReservation, reservationNumber } from '@ev/shared';
import { useTranslation } from 'react-i18next';

import { UK_TIME_ZONE } from '@/features/energy/uk-zone';
import { termIn } from '@/features/reservations/term-in';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import type { MailRequest } from './admin-mail-dialog';
import { AdminReservationActions } from './admin-reservation-actions';
import {
  type AdminReservationState,
  adminReservationState,
  fullName,
  type Presence,
  presence,
} from './admin-reservations';

/** The design's status pills, the same in every theme. */
const STATUS_PILL: Record<AdminReservationState, string> = {
  upcoming: 'bg-[#E3F4EE] text-[#0B5C4C]',
  inProgress: 'bg-[#D4F75A] text-[#15171C]',
  finished: 'bg-[#EEEDE7] text-[#5B5E66]',
  noShow: 'bg-[#FDECEA] text-[#8F1D14]',
  cancelled: 'bg-[#EEEDE7] text-[#5B5E66]',
};

const PRESENCE_LOOK: Record<Presence['kind'], { ink: string; dot: string }> = {
  waiting: { ink: 'text-muted-foreground', dot: 'bg-[#CFCBC2]' },
  confirmed: { ink: 'text-clean', dot: 'bg-[#2F9C85]' },
  unconfirmed: { ink: 'text-muted-foreground', dot: 'bg-[#CFCBC2]' },
  absent: { ink: 'text-err-ink', dot: 'bg-[#C93428]' },
  cancelled: { ink: 'text-muted-foreground', dot: 'bg-transparent' },
};

/** One reservation of the panel's list (design `AdminRezerwacje`), its times in the UK. */
export function AdminReservationRow({
  reservation,
  now,
  onMail,
}: {
  reservation: AdminReservation;
  now: number;
  /** Opens „Wyślij e-mail” to the client. */
  onMail: (request: MailRequest) => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const term = termIn(format, reservation.start, reservation.end, UK_TIME_ZONE);
  const state = adminReservationState(reservation, now);
  const arrival = presence(reservation, now);
  const ukTime = (at: number | string) =>
    format.dateTime(new Date(at), { timeZone: UK_TIME_ZONE, hour: '2-digit', minute: '2-digit' });
  const name = fullName(reservation.user);

  return (
    <tr className="border-b border-line last:border-b-0">
      <td className="px-3 py-3 font-mono text-[13px] font-medium whitespace-nowrap">
        {reservationNumber(reservation.id)}
      </td>
      <td className="px-3 py-3">
        <span className="block font-semibold whitespace-nowrap">{name}</span>
        <span className="block text-[13px] whitespace-nowrap text-muted-foreground">
          {reservation.user.email}
        </span>
      </td>
      <td className="px-3 py-3 whitespace-nowrap">
        <span className="block font-semibold">{reservation.charger.code}</span>
        <span className="block text-[13px] text-muted-foreground">{reservation.charger.city}</span>
      </td>
      <td className="px-3 py-3 whitespace-nowrap">
        <span className="block font-semibold">{term.day}</span>
        <span className="block font-mono text-[13px] font-medium text-muted-foreground">
          {t('admin.reservations.hours', { from: term.from, to: term.to })}
        </span>
      </td>
      <td className="px-3 py-3">
        <span
          className={cn(
            'flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap',
            PRESENCE_LOOK[arrival.kind].ink,
          )}
        >
          <span
            aria-hidden="true"
            className={cn('size-2 rounded-full', PRESENCE_LOOK[arrival.kind].dot)}
          />
          {t(`admin.reservations.presence.${arrival.kind}`)}
        </span>
        <span className="block text-xs whitespace-nowrap text-muted-foreground">
          {presenceDetail(arrival)}
        </span>
      </td>
      <td className="px-3 py-3">
        <span
          className={cn(
            'inline-block rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap',
            STATUS_PILL[state],
          )}
        >
          {t(`admin.reservations.status.${state}`)}
        </span>
      </td>
      <td className="px-3 py-3 text-right whitespace-nowrap">
        <AdminReservationActions
          reservation={reservation}
          canMarkAttended={state === 'noShow'}
          canCancel={state === 'upcoming'}
          onMail={() =>
            onMail({
              recipient: reservation.user,
              template: state === 'noShow' ? 'noShow' : 'custom',
            })
          }
        />
      </td>
    </tr>
  );

  function presenceDetail(value: Presence): string | null {
    switch (value.kind) {
      case 'waiting':
        return now < value.from
          ? t('admin.reservations.detail.checkInFrom', { time: ukTime(value.from) })
          : t('admin.reservations.detail.checkInUntil', { time: ukTime(value.until) });
      case 'confirmed':
        return value.method
          ? t('admin.reservations.detail.confirmed', {
              time: ukTime(value.at),
              method: t(`admin.reservations.method.${value.method}`),
            })
          : ukTime(value.at);
      case 'absent':
        return t('admin.reservations.detail.absent', { time: ukTime(value.until) });
      case 'cancelled':
        return t(`admin.reservations.detail.cancelledBy.${value.by ?? 'unknown'}`);
      case 'unconfirmed':
        return null;
    }
  }
}
