import type { Booking } from '@ev/shared';
import { type Ref, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import type { BookableDays } from './start-slots';
import { ukDate } from './start-slots';
import { useBookings } from './use-bookings';
import { type CalendarBlock, calendarWeek, type Interval } from './week-calendar';

const NO_BOOKINGS: readonly Booking[] = [];

/** The bar's colours, on a day button as it is and once picked (dark), as in the design. */
function barStyle(block: CalendarBlock, pressed: boolean): string {
  if (block.kind === 'selected') {
    return block.conflict ? 'bg-err-ink' : 'bg-cta';
  }
  if (block.kind === 'mine') {
    return pressed ? 'bg-cta' : 'bg-clean';
  }
  return pressed ? 'bg-bg' : 'bg-muted-foreground/60';
}

/**
 * „Tydzień” of the day picker (design `Rezerwacja`): seven day buttons, each with its day of the
 * picked charger as a bar from midnight (top) to midnight (bottom). The week is the one of the
 * availability calendar, so both move together.
 */
export function WeekStrip({
  week,
  value,
  bookable,
  chargerId,
  selected,
  now,
  onSelect,
  focusRef,
}: {
  /** The Monday of the week, `YYYY-MM-DD`. */
  week: string;
  value: string;
  bookable: BookableDays;
  chargerId: string | undefined;
  selected: Interval | undefined;
  now: number;
  onSelect: (date: string) => void;
  focusRef: Ref<HTMLButtonElement>;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const bookings = useBookings(chargerId, week);
  const days = useMemo(
    () => calendarWeek(week, bookings.data ?? NO_BOOKINGS, selected, now),
    [week, bookings.data, selected, now],
  );
  const today = ukDate(now);
  const isBookable = (date: string) => date >= bookable.first && date <= bookable.last;
  const focusDay = days.find((day) => isBookable(day.date))?.date;

  return (
    <>
      <div className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const pressed = day.date === value;
          const isToday = day.date === today;
          const name = format.day(day.date, { weekday: 'long', day: 'numeric', month: 'long' });
          const label = isToday ? t('reservation.day.today', { day: name }) : name;
          const booked = day.blocks.some((block) => block.kind !== 'selected');
          return (
            <button
              key={day.date}
              ref={day.date === (value || focusDay) ? focusRef : undefined}
              type="button"
              disabled={!isBookable(day.date)}
              aria-pressed={pressed}
              aria-label={booked ? t('reservation.day.booked', { day: label }) : label}
              onClick={() => onSelect(day.date)}
              className={cn(
                'flex min-w-0 flex-col items-center gap-1 rounded-xl border border-line pt-2 pb-2.5 transition-colors disabled:cursor-not-allowed disabled:opacity-35 aria-pressed:border-sel-bg aria-pressed:bg-sel-bg aria-pressed:text-sel-ink',
                isToday && 'border-ink',
              )}
            >
              <span className="text-[11px] font-semibold tracking-[0.02em] opacity-75">
                {format.day(day.date, { weekday: 'short' })}
              </span>
              <span className="font-display text-lg leading-tight font-semibold">
                {Number(day.date.slice(8))}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'relative mt-0.5 h-14 w-2.5 overflow-hidden rounded-[5px]',
                  pressed ? 'bg-sel-ink/20' : 'bg-chip',
                )}
              >
                {isToday && day.unavailable > 0 && day.unavailable < 1 && (
                  <span
                    className="absolute inset-x-0 top-0 bg-[image:repeating-linear-gradient(135deg,transparent_0_2px,var(--hatch)_2px_4px)]"
                    style={{ height: `${day.unavailable * 100}%` }}
                  />
                )}
                {day.blocks.map((block) => (
                  <span
                    key={`${block.kind}-${block.start}`}
                    className={cn('absolute inset-x-0', barStyle(block, pressed))}
                    style={{ top: `${block.top * 100}%`, height: `${block.height * 100}%` }}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {chargerId ? t('reservation.day.weekHint') : t('reservation.day.weekHintNoCharger')}
      </p>
    </>
  );
}
