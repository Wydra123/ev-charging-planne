import type { Booking, Charger } from '@ev/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { memo, type ReactNode, useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { UK_TIME_ZONE } from '@/features/energy/uk-zone';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';
import { Button } from '@/shared/ui/button';

import { addDays } from './calendar-month';
import { bookableDays, ukDate } from './start-slots';
import { termIn } from './term-in';
import { useBookings } from './use-bookings';
import {
  CALENDAR_HOURS,
  type CalendarBlock,
  calendarWeek,
  type Interval,
  mondayOf,
} from './week-calendar';

const BLOCK_STYLES: Record<CalendarBlock['kind'], string> = {
  mine: 'bg-clean text-bg',
  busy: 'bg-busy text-busy-ink',
  // The CTA pair: ink on the half-transparent band was below 4.5:1 in the dark modes (T5.13).
  selected: 'border-2 border-dashed border-ink bg-cta text-cta-ink',
};

const BLOCK_LABELS = {
  mine: 'reservation.calendar.block.mine',
  busy: 'reservation.calendar.block.busy',
  selected: 'reservation.calendar.block.selected',
} as const;

const HATCH = 'bg-[image:repeating-linear-gradient(135deg,transparent_0_6px,var(--hatch)_6px_8px)]';

/**
 * „Zajętość”: a week of the picked charger in UK time (D-41), its reservations as blocks (the
 * visitor's own in green), the term picked in the form, and free hours that a click turns into
 * the form's start. Weeks go from this one to the one of the last bookable day. Below 760 px the
 * design shows the picked day as a bar in the form instead (`FreeHours`).
 */
const NO_BOOKINGS: readonly Booking[] = [];

export const AvailabilityCalendar = memo(function AvailabilityCalendar({
  charger,
  week,
  onWeekChange,
  now,
  selected,
  onPick,
}: {
  charger: Charger | undefined;
  /** The Monday of the week shown, `YYYY-MM-DD`. */
  week: string;
  onWeekChange: (monday: string) => void;
  now: number;
  selected: Interval | undefined;
  /** A free hour was clicked: its start instant. */
  onPick: (start: string) => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const headingId = useId();
  const bookings = useBookings(charger?.id, week);

  const today = ukDate(now);
  const thisWeek = mondayOf(today);
  const lastWeek = mondayOf(bookableDays(now).last);
  const days = useMemo(
    () => calendarWeek(week, bookings.data ?? NO_BOOKINGS, selected, now),
    [week, bookings.data, selected, now],
  );

  const overlay = !charger ? (
    <p className="max-w-70 text-center font-semibold">{t('reservation.calendar.pickCharger')}</p>
  ) : bookings.isError ? (
    <div role="alert" className="flex flex-col items-center gap-3 text-center font-semibold">
      {t('reservation.calendar.error')}
      <Button type="button" variant="outline" size="sm" onClick={() => void bookings.refetch()}>
        {t('reservation.calendar.retry')}
      </Button>
    </div>
  ) : bookings.isPending ? (
    <p role="status" className="font-semibold">
      {t('reservation.calendar.loading')}
    </p>
  ) : null;

  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-[2_1_560px] flex-col gap-4 rounded-[18px] border border-line bg-surface p-6 max-[760px]:hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="font-display text-[22px] font-semibold">
            {t('reservation.calendar.title', {
              charger: charger
                ? t('reservation.summary.charger', {
                    code: charger.code,
                    city: charger.city,
                    name: charger.name,
                  })
                : t('reservation.calendar.noCharger'),
            })}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{t('reservation.calendar.hint')}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onWeekChange(thisWeek)}
            className="min-h-11 rounded-[10px] border border-line px-3.5 text-sm font-semibold"
          >
            {t('reservation.calendar.today')}
          </button>
          <WeekButton
            label={t('reservation.calendar.previous')}
            disabled={week <= thisWeek}
            onClick={() => onWeekChange(addDays(week, -7))}
          >
            <ChevronLeft aria-hidden className="size-5" />
          </WeekButton>
          <span aria-live="polite" className="min-w-37.5 px-1.5 text-center font-semibold">
            {format.dayRange(week, addDays(week, 6), {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </span>
          <WeekButton
            label={t('reservation.calendar.next')}
            disabled={week >= lastWeek}
            onClick={() => onWeekChange(addDays(week, 7))}
          >
            <ChevronRight aria-hidden className="size-5" />
          </WeekButton>
        </div>
      </div>

      {/* A wide table scrolls in its own box, so the page never scrolls sideways. */}
      <div className="overflow-x-auto">
        <div className="relative min-w-155">
          <div aria-hidden className="mb-1.5 flex pl-12">
            {days.map(({ date }) => (
              <div
                key={date}
                className={cn(
                  'flex-1 text-center text-xs text-muted-foreground',
                  date === today && 'font-bold text-ink',
                )}
              >
                {format.day(date, { weekday: 'short', day: 'numeric' })}
              </div>
            ))}
          </div>
          <div className="flex">
            <div aria-hidden className="w-12 shrink-0">
              {Array.from({ length: CALENDAR_HOURS }, (_, hour) => (
                <div
                  key={hour}
                  className="h-6 -translate-y-1 font-mono text-[10px] leading-none text-muted-foreground"
                >
                  {hourLabel(hour)}
                </div>
              ))}
            </div>
            {days.map((day) => {
              const dayName = format.day(day.date, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              });
              return (
                <div
                  key={day.date}
                  role="group"
                  aria-label={dayName}
                  className={cn(
                    'relative h-144 flex-1 border-l border-line',
                    day.date === today && 'bg-today-col',
                  )}
                >
                  {day.cells.map((cell) => (
                    // Out of the tab order, as in the design: the form is the keyboard's way.
                    <button
                      key={cell.hour}
                      type="button"
                      tabIndex={-1}
                      disabled={!charger || !cell.open}
                      aria-label={`${dayName}, ${hourLabel(cell.hour)}`}
                      onClick={() => cell.start && onPick(cell.start)}
                      className="block h-6 w-full border-b border-grid enabled:cursor-pointer enabled:hover:bg-cta-tint"
                    />
                  ))}
                  {day.unavailable > 0 && (
                    <div
                      aria-hidden
                      className={cn('pointer-events-none absolute inset-x-0 top-0', HATCH)}
                      style={{ height: `${day.unavailable * 100}%` }}
                    />
                  )}
                  {day.blocks.map((block) => {
                    const term = termIn(format, block.start, block.end, UK_TIME_ZONE);
                    return (
                      <div
                        key={`${block.kind}-${block.start}`}
                        className={cn(
                          'pointer-events-none absolute inset-x-0.75 overflow-hidden rounded-[7px] px-1.5 py-0.75 text-[11px] leading-tight transition-[top,height]',
                          BLOCK_STYLES[block.kind],
                          block.conflict && 'border-err-ink bg-err-bg text-err-ink',
                        )}
                        style={{ top: `${block.top * 100}%`, height: `${block.height * 100}%` }}
                      >
                        <span className="block font-bold">
                          {t(
                            block.conflict
                              ? 'reservation.calendar.block.conflict'
                              : BLOCK_LABELS[block.kind],
                          )}
                        </span>
                        <span className="block font-mono text-[10px]">
                          {term.from}–{term.to}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
          {overlay && (
            <div className="absolute top-6 right-0 bottom-0 left-12 flex items-center justify-center rounded-lg bg-veil p-4">
              {overlay}
            </div>
          )}
        </div>
      </div>

      <ul className="flex flex-wrap gap-x-4.5 gap-y-2 text-[13px] text-muted-foreground">
        <LegendItem swatch="bg-clean">{t('reservation.calendar.legend.mine')}</LegendItem>
        <LegendItem swatch="bg-busy">{t('reservation.calendar.legend.busy')}</LegendItem>
        <LegendItem swatch="border-2 border-dashed border-ink bg-cta">
          {t('reservation.calendar.legend.selected')}
        </LegendItem>
        <LegendItem swatch={cn('border border-line', HATCH)}>
          {t('reservation.calendar.legend.unavailable')}
        </LegendItem>
      </ul>
    </section>
  );
});

function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

function LegendItem({ swatch, children }: { swatch: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden className={cn('size-3.5 rounded-sm', swatch)} />
      {children}
    </li>
  );
}

function WeekButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      // aria-disabled, not disabled: reaching the last week must not drop the focus on the page.
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className="flex size-11 items-center justify-center rounded-[10px] border border-line aria-disabled:cursor-default aria-disabled:opacity-35"
    >
      {children}
    </button>
  );
}
