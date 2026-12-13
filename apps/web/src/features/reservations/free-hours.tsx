import type { Booking, Charger } from '@ev/shared';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { UK_TIME_ZONE } from '@/features/energy/uk-zone';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';
import { Button } from '@/shared/ui/button';

import { ukDate } from './start-slots';
import { useBookings } from './use-bookings';
import { type CalendarBlock, calendarWeek, type Interval, mondayOf } from './week-calendar';

const NO_BOOKINGS: readonly Booking[] = [];

const BLOCK_STYLES: Record<CalendarBlock['kind'], string> = {
  mine: 'bg-clean',
  busy: 'bg-busy',
  selected: 'border-2 border-dashed border-ink bg-cta',
};

const BLOCK_LABELS = {
  mine: 'reservation.calendar.block.mine',
  busy: 'reservation.calendar.block.busy',
  selected: 'reservation.calendar.block.selected',
} as const;

const HOURS_AXIS = ['00', '06', '12', '18', '24'];

/**
 * „Wolne godziny” (design `Rezerwacja`, below 760 px): the picked day of the picked charger as one
 * bar from midnight to midnight, in place of the week's calendar, which does not fit a phone.
 * The same data as the calendar's (`calendarWeek`), so both tell the same.
 */
export function FreeHours({
  charger,
  date,
  selected,
  now,
}: {
  charger: Charger | undefined;
  /** The picked UK day, `YYYY-MM-DD`; empty until one is picked. */
  date: string;
  selected: Interval | undefined;
  now: number;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const shown = charger && date ? { charger, date } : undefined;
  // The week's query, shared with the calendar (hidden on a phone, but still there); nothing is
  // asked until a day is picked.
  const bookings = useBookings(shown?.charger.id, mondayOf(date || ukDate(now)));
  const ready = shown !== undefined;
  const day = useMemo(
    () =>
      ready
        ? calendarWeek(mondayOf(date), bookings.data ?? NO_BOOKINGS, selected, now).find(
            (each) => each.date === date,
          )
        : undefined,
    [ready, date, bookings.data, selected, now],
  );
  const dayName = date ? format.day(date, { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  const time = (at: string) =>
    format.dateTime(at, { timeZone: UK_TIME_ZONE, hour: '2-digit', minute: '2-digit' });
  const blockLabel = (block: CalendarBlock) =>
    t('reservation.freeHours.block', {
      label: t(block.conflict ? 'reservation.calendar.block.conflict' : BLOCK_LABELS[block.kind]),
      from: time(block.start),
      to: time(block.end),
    });

  return (
    <section
      aria-labelledby="free-hours"
      // The design swaps the week's calendar for this card at 760 px.
      className="flex flex-col gap-3.5 rounded-[14px] border border-line p-4 min-[761px]:hidden"
    >
      <div>
        <h3 id="free-hours" className="font-display text-lg font-semibold">
          {t('reservation.freeHours.title')}
        </h3>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {shown
            ? t('reservation.freeHours.of', { day: dayName, code: shown.charger.code })
            : t('reservation.freeHours.empty')}
        </p>
      </div>
      {!shown ? (
        <p className="rounded-xl bg-chip p-3.5 text-center font-semibold">
          {charger ? t('reservation.freeHours.pickDay') : t('reservation.freeHours.pickCharger')}
        </p>
      ) : bookings.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm font-semibold">
          {t('reservation.calendar.error')}
          <Button type="button" variant="outline" size="sm" onClick={() => void bookings.refetch()}>
            {t('reservation.calendar.retry')}
          </Button>
        </div>
      ) : (
        day && (
          <>
            <div>
              <div
                role="img"
                aria-label={t('reservation.freeHours.bar', {
                  code: shown.charger.code,
                  day: dayName,
                  blocks:
                    day.blocks.length > 0
                      ? day.blocks.map(blockLabel).join(', ')
                      : t('reservation.freeHours.none'),
                })}
                className="relative h-10 overflow-hidden rounded-[10px] bg-chip"
              >
                {day.unavailable > 0 && (
                  <div
                    className="absolute inset-y-0 left-0 bg-[image:repeating-linear-gradient(135deg,transparent_0_4px,var(--hatch)_4px_6px)]"
                    style={{ width: `${day.unavailable * 100}%` }}
                  />
                )}
                {day.blocks.map((block) => (
                  <div
                    key={`${block.kind}-${block.start}`}
                    className={cn(
                      'absolute inset-y-0 rounded-md transition-[left,width]',
                      BLOCK_STYLES[block.kind],
                      block.conflict && 'border-err-ink bg-err-bg',
                    )}
                    style={{ left: `${block.top * 100}%`, width: `${block.height * 100}%` }}
                  />
                ))}
              </div>
              <div
                aria-hidden="true"
                className="mt-1 flex justify-between font-mono text-[10px] text-muted-foreground"
              >
                {HOURS_AXIS.map((hour) => (
                  <span key={hour}>{hour}</span>
                ))}
              </div>
            </div>
            <ul className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-xs text-muted-foreground">
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-3 rounded-[3px] bg-clean" />
                {t('reservation.freeHours.legend.mine')}
              </li>
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-3 rounded-[3px] bg-busy" />
                {t('reservation.freeHours.legend.busy')}
              </li>
              <li className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-3 rounded-[3px] border-2 border-dashed border-ink"
                />
                {t('reservation.freeHours.legend.selected')}
              </li>
            </ul>
          </>
        )
      )}
    </section>
  );
}
