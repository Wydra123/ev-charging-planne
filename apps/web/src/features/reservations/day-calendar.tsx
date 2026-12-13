import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type ReactNode, type Ref, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import { addDays, addMonths, monthGrid, monthOf } from './calendar-month';
import { type BookableDays, ukDate } from './start-slots';
import { useBookingsIn } from './use-bookings';
import { bookedDays, type Interval, mondayOf, monthRange } from './week-calendar';
import { WeekStrip } from './week-strip';

/** Any Monday: the calendar's header names the days of the week from it. */
const A_MONDAY = '2024-01-01';

const DOT_STYLES = { mine: 'bg-clean', busy: 'bg-muted-foreground' } as const;

const VIEWS = ['month', 'week'] as const;
type CalendarView = (typeof VIEWS)[number];

/**
 * The design's day picker of UK days: a month, or a week with each day's bookings as a bar. Only
 * the bookable days can be picked, and the months and weeks go from the first bookable day's to
 * the last one's. A dot marks the days the picked charger has reservations, green when one of
 * them is the visitor's own.
 */
export function DayCalendar({
  value,
  bookable,
  onSelect,
  focusRef,
  chargerId,
  week,
  onWeekChange,
  selected,
  now,
}: {
  value: string;
  bookable: BookableDays;
  onSelect: (date: string) => void;
  /** Where the form puts the focus when no day is picked yet. */
  focusRef: Ref<HTMLButtonElement>;
  chargerId: string | undefined;
  /** The Monday of the week shown, shared with the availability calendar. */
  week: string;
  onWeekChange: (monday: string) => void;
  /** The term picked in the form, drawn in the week's bars. */
  selected: Interval | undefined;
  now: number;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  // The UK day of now, outlined. Late in the evening it may already be closed for bookings.
  const today = ukDate(now);
  const [view, setView] = useState<CalendarView>('month');
  const [month, setMonth] = useState(() => monthOf(value || bookable.first));
  // A day picked elsewhere (the availability calendar) opens its month.
  const [shownValue, setShownValue] = useState(value);
  if (value !== shownValue) {
    setShownValue(value);
    if (value) {
      setMonth(monthOf(value));
    }
  }

  const firstMonth = monthOf(bookable.first);
  const lastMonth = monthOf(bookable.last);
  // The bookable days move with the clock, and the open month must stay among them.
  const shown = month < firstMonth ? firstMonth : month > lastMonth ? lastMonth : month;
  const isBookable = (date: string) => date >= bookable.first && date <= bookable.last;
  const days = monthGrid(shown);
  const focusDay = days.find((date) => date !== null && isBookable(date));
  const firstWeek = mondayOf(bookable.first);
  const lastWeek = mondayOf(bookable.last);
  // The month's bookings only while the month is shown: the week asks for its own.
  const monthBookings = useBookingsIn(view === 'month' ? chargerId : undefined, monthRange(shown));
  const booked = useMemo(() => bookedDays(monthBookings.data ?? []), [monthBookings.data]);

  const switchTo = (next: CalendarView) => {
    setView(next);
    if (next === 'week' && value) {
      onWeekChange(mondayOf(value));
    }
    if (next === 'month') {
      setMonth(monthOf(value || addDays(week, 3)));
    }
  };
  const nav =
    view === 'month'
      ? {
          previous: t('reservation.day.previous'),
          next: t('reservation.day.next'),
          title: format.day(`${shown}-01`, { month: 'long', year: 'numeric' }),
          atFirst: shown <= firstMonth,
          atLast: shown >= lastMonth,
          go: (step: number) => setMonth(addMonths(shown, step)),
        }
      : {
          previous: t('reservation.day.previousWeek'),
          next: t('reservation.day.nextWeek'),
          title: format.dayRange(week, addDays(week, 6), { day: 'numeric', month: 'long' }),
          atFirst: week <= firstWeek,
          atLast: week >= lastWeek,
          go: (step: number) => onWeekChange(addDays(week, step * 7)),
        };

  return (
    <div className="rounded-[14px] border border-line p-3">
      <div
        role="group"
        aria-label={t('reservation.day.view')}
        className="mb-2.5 flex gap-1 rounded-xl bg-chip p-1"
      >
        {VIEWS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={view === option}
            onClick={() => switchTo(option)}
            className="min-h-10 flex-1 rounded-[9px] text-sm font-semibold text-muted-foreground transition-colors aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-[0_1px_3px_rgba(0,0,0,0.14)]"
          >
            {t(`reservation.day.views.${option}`)}
          </button>
        ))}
      </div>
      <div className="mb-2 flex items-center justify-between">
        <MonthButton label={nav.previous} disabled={nav.atFirst} onClick={() => nav.go(-1)}>
          <ChevronLeft aria-hidden className="size-5" />
        </MonthButton>
        <span
          aria-live="polite"
          className="font-display text-[17px] font-semibold first-letter:uppercase"
        >
          {nav.title}
        </span>
        <MonthButton label={nav.next} disabled={nav.atLast} onClick={() => nav.go(1)}>
          <ChevronRight aria-hidden className="size-5" />
        </MonthButton>
      </div>
      {view === 'week' ? (
        <WeekStrip
          week={week}
          value={value}
          bookable={bookable}
          chargerId={chargerId}
          selected={selected}
          now={now}
          onSelect={onSelect}
          focusRef={focusRef}
        />
      ) : (
        monthDays()
      )}
    </div>
  );

  /** The month's days; a plain function, so the buttons stay the same elements between renders. */
  function monthDays() {
    return (
      <>
        <div
          aria-hidden
          className="mb-1 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted-foreground"
        >
          {Array.from({ length: 7 }, (_, index) => (
            <span key={index}>{format.day(addDays(A_MONDAY, index), { weekday: 'short' })}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((date, index) => {
            if (date === null) {
              return <span key={`blank-${index}`} />;
            }
            const name = format.day(date, { weekday: 'long', day: 'numeric', month: 'long' });
            const isToday = date === today;
            const label = isToday ? t('reservation.day.today', { day: name }) : name;
            const dot = booked.get(date);
            const pressed = date === value;
            return (
              <button
                key={date}
                ref={date === (value || focusDay) ? focusRef : undefined}
                type="button"
                disabled={!isBookable(date)}
                aria-pressed={pressed}
                aria-label={dot ? t('reservation.day.booked', { day: label }) : label}
                onClick={() => onSelect(date)}
                className={cn(
                  'flex h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-[10px] border border-transparent text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-35 aria-pressed:bg-sel-bg aria-pressed:text-sel-ink',
                  isToday && 'border-ink',
                )}
              >
                <span>{Number(date.slice(8))}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-1.25 rounded-full',
                    dot && (pressed ? 'bg-sel-ink' : DOT_STYLES[dot]),
                  )}
                />
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{t('reservation.day.hint')}</p>
      </>
    );
  }
}

function MonthButton({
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
      // aria-disabled, not disabled: reaching the last month must not drop the focus on the page.
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className="flex size-11 items-center justify-center rounded-[10px] border border-line aria-disabled:cursor-default aria-disabled:opacity-35"
    >
      {children}
    </button>
  );
}
