import type { Me, Reservation } from '@ev/shared';
import { Bell, BellOff, CalendarDays, ChevronRight } from 'lucide-react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { UK_TIME_ZONE } from '@/features/energy/uk-zone';
import { type Format, useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import { checkInPrompt } from './check-in';
import {
  canCancel,
  type ReservationState,
  reservationHours,
  reservationState,
} from './my-reservations';
import { isUkToday, type ReminderStatus, reminderStatus } from './reminders';
import { termIn } from './term-in';

const STATUS_STYLES: Record<ReservationState, string> = {
  today: 'bg-today-bg text-today-ink',
  inProgress: 'bg-today-bg text-today-ink',
  upcoming: 'bg-ok-bg text-ok-ink',
  finished: 'bg-chip text-muted-foreground',
  cancelled: 'bg-chip text-muted-foreground',
  noShow: 'bg-err-bg text-err-ink',
};

const CELL = 'border-b border-line px-4 py-3.5 text-left align-middle';

/**
 * The reservations of one tab as the design's table: term, charger, length, status with the
 * reminder and, on its day, the way to confirm arrival (D-149), the reminder's bell and the .ics
 * of a reservation still ahead, and the cancel button. Narrower screens scroll the table in its own box (the page never scrolls sideways).
 */
export function ReservationTable({
  label,
  reservations,
  powerOf,
  now,
  me,
  onCancel,
  onSaveIcs,
  onSetReminder,
  reminderPendingId,
}: {
  /** The table's accessible name, after its tab. */
  label: string;
  reservations: Reservation[];
  /** The charger's power, when the list of chargers knows it; the reservation does not carry it. */
  powerOf: (chargerId: string) => number | undefined;
  now: number;
  onCancel: (reservation: Reservation) => void;
  /** Saves the reservation as an .ics file. */
  onSaveIcs: (reservation: Reservation) => void;
  /** The signed-in account: its reminder lead and whether reminders are on (D-193). */
  me: Me;
  onSetReminder: (reservation: Reservation, remind: boolean) => void;
  /** The reservation whose reminder is being changed, if any. */
  reminderPendingId: string | undefined;
}) {
  const { t } = useTranslation();
  const format = useFormat();

  return (
    <div className="overflow-x-auto">
      <table
        aria-label={label}
        className="w-full min-w-190 border-separate border-spacing-0 text-[15px]"
      >
        <thead>
          <tr className="text-xs font-semibold tracking-[0.05em] uppercase">
            <th scope="col" className={cn(CELL, 'w-[26%]')}>
              {t('reservations.table.term')}
            </th>
            <th scope="col" className={cn(CELL, 'w-[30%]')}>
              {t('reservations.table.charger')}
            </th>
            <th scope="col" className={cn(CELL, 'w-[10%]')}>
              {t('reservations.table.hours')}
            </th>
            <th scope="col" className={cn(CELL, 'w-[14%]')}>
              {t('reservations.table.status')}
            </th>
            <th scope="col" className={cn(CELL, 'text-right')}>
              {t('reservations.table.actions')}
            </th>
          </tr>
        </thead>
        <tbody className="[&>tr:last-child>*]:border-b-0">
          {reservations.map((reservation) => {
            const state = reservationState(reservation, now);
            const term = termIn(format, reservation.start, reservation.end, UK_TIME_ZONE);
            const day = format.dateTime(reservation.start, {
              weekday: 'short',
              day: 'numeric',
              month: 'long',
              timeZone: UK_TIME_ZONE,
            });
            const power = powerOf(reservation.charger.id);
            const reminder = reminderStatus(reservation, me, now);
            const reminderText = reminderLine(reminder, now, format, t);
            const checkIn = checkInPrompt(reservation, now);
            return (
              <tr key={reservation.id}>
                <th scope="row" className={cn(CELL, 'font-normal')}>
                  <span className="block font-semibold">{day}</span>
                  <span className="block font-mono text-[13px] text-muted-foreground">
                    {t('reservations.row.time', { from: term.from, to: term.to })}
                  </span>
                </th>
                <td className={CELL}>
                  <span className="block font-semibold">
                    {t('reservations.row.charger', reservation.charger)}
                  </span>
                  <span className="block text-[13px] text-muted-foreground">
                    {power === undefined
                      ? reservation.charger.code
                      : t('reservations.row.details', {
                          code: reservation.charger.code,
                          power: format.number(power),
                        })}
                  </span>
                </td>
                <td className={CELL}>
                  {t('reservations.row.hours', { hours: reservationHours(reservation) })}
                </td>
                <td className={CELL}>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold',
                      STATUS_STYLES[state],
                    )}
                  >
                    {(state === 'today' || state === 'inProgress') && (
                      <span aria-hidden className="size-2 animate-glow rounded-full bg-current" />
                    )}
                    {t(`reservations.status.${state}`)}
                  </span>
                  {reminderText && (
                    <span
                      className={cn(
                        'mt-1.5 block text-xs font-semibold whitespace-nowrap',
                        reminder.kind === 'on' ? 'text-brand-text' : 'text-muted-foreground',
                      )}
                    >
                      {reminderText}
                    </span>
                  )}
                  {checkIn && (
                    <Link
                      to={`/reservations/${reservation.id}/check-in`}
                      className="mt-1.5 flex w-fit items-center gap-1 text-xs font-bold whitespace-nowrap text-ink hover:underline"
                    >
                      {checkIn.open
                        ? t('reservations.checkIn.open')
                        : t('reservations.checkIn.from', {
                            time: format.dateTime(new Date(checkIn.opensAt), {
                              hour: '2-digit',
                              minute: '2-digit',
                              timeZone: UK_TIME_ZONE,
                            }),
                          })}
                      <ChevronRight aria-hidden className="size-3" strokeWidth={2.4} />
                    </Link>
                  )}
                </td>
                <td className={cn(CELL, 'text-right')}>
                  <span className="inline-flex gap-2">
                    {(reminder.kind === 'on' || (reminder.kind === 'off' && reminder.at)) && (
                      <ReminderBell
                        on={reminder.kind === 'on'}
                        when={whenText(
                          reminder.kind === 'on' ? reminder.at : (reminder.at ?? ''),
                          now,
                          format,
                          t,
                        )}
                        pending={reminderPendingId === reservation.id}
                        onPress={() => onSetReminder(reservation, reminder.kind !== 'on')}
                      />
                    )}
                    {(state === 'today' || state === 'upcoming' || state === 'inProgress') && (
                      <button
                        type="button"
                        aria-label={t('reservations.export.row', { ...term, day })}
                        title={t('reservations.export.row', { ...term, day })}
                        onClick={() => onSaveIcs(reservation)}
                        className="inline-flex size-11 items-center justify-center rounded-md border border-line transition-colors hover:bg-chip"
                      >
                        <CalendarDays aria-hidden className="size-4.5" />
                      </button>
                    )}
                    {canCancel(reservation, now) && (
                      <button
                        type="button"
                        aria-label={t('reservations.cancel.actionLabel', {
                          ...term,
                          day,
                          charger: reservation.charger.code,
                        })}
                        onClick={() => onCancel(reservation)}
                        className="min-h-11 rounded-md border border-err-bd px-3.5 text-sm font-semibold text-err-ink transition-colors hover:bg-err-bg"
                      >
                        {t('reservations.cancel.action')}
                      </button>
                    )}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

type Translate = TFunction;

/** „dziś 18:00”, or „pt., 11.12, 06:00” on another day; UK time, like the rest of the table. */
function whenText(instant: Date | string, now: number, format: Format, t: Translate): string {
  const time = format.dateTime(instant, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: UK_TIME_ZONE,
  });
  if (isUkToday(instant, now)) {
    return t('reservations.reminder.today', { time });
  }
  const day = format.dateTime(instant, {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    timeZone: UK_TIME_ZONE,
  });
  return t('reservations.reminder.day', { day, time });
}

/** The line under the status (design `Moje`), or nothing for a row without a reminder to tell. */
function reminderLine(
  reminder: ReminderStatus,
  now: number,
  format: Format,
  t: Translate,
): string | undefined {
  switch (reminder.kind) {
    case 'none':
      return undefined;
    case 'sent':
      return t('reservations.reminder.sent', { when: whenText(reminder.at, now, format, t) });
    case 'accountOff':
      return t('reservations.reminder.accountOff');
    case 'on':
      return t('reservations.reminder.on', { when: whenText(reminder.at, now, format, t) });
    case 'off':
      return t('reservations.reminder.off');
  }
}

/** The bell of a row: turns the reservation's reminder on or off (D-193). */
function ReminderBell({
  on,
  when,
  pending,
  onPress,
}: {
  on: boolean;
  /** When the reminder is, or would be, due. */
  when: string;
  pending: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const label = on
    ? t('reservations.reminder.turnOff', { when })
    : t('reservations.reminder.turnOn', { when });
  return (
    // aria-disabled while saving: the focus stays on the bell that was pressed.
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      title={label}
      aria-disabled={pending}
      onClick={pending ? undefined : onPress}
      className={cn(
        'inline-flex size-11 items-center justify-center rounded-md border transition-colors aria-disabled:opacity-60',
        on
          ? 'border-brand bg-brand-soft text-brand-text'
          : 'border-line text-muted-foreground hover:bg-chip',
      )}
    >
      {on ? (
        <Bell aria-hidden className="size-4.5" />
      ) : (
        <BellOff aria-hidden className="size-4.5" />
      )}
    </button>
  );
}
