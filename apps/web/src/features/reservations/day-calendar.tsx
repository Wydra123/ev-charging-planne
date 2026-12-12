import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type ReactNode, type Ref, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import { addDays, addMonths, monthGrid, monthOf } from './calendar-month';
import type { BookableDays } from './start-slots';

/** Any Monday: the calendar's header names the days of the week from it. */
const A_MONDAY = '2024-01-01';

/**
 * The design's month calendar of UK days. Only the bookable days can be picked, and the months
 * go from the first bookable day's to the last one's. Busy days of the charger come with the
 * availability calendar (T5.11).
 */
export function DayCalendar({
  value,
  today,
  bookable,
  onSelect,
  focusRef,
}: {
  value: string;
  /** The UK day of now, outlined. Late in the evening it may already be closed for bookings. */
  today: string;
  bookable: BookableDays;
  onSelect: (date: string) => void;
  /** Where the form puts the focus when no day is picked yet. */
  focusRef: Ref<HTMLButtonElement>;
}) {
  const { t } = useTranslation();
  const format = useFormat();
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

  return (
    <div className="rounded-[14px] border border-line p-3">
      <div className="mb-2 flex items-center justify-between">
        <MonthButton
          label={t('reservation.day.previous')}
          disabled={shown <= firstMonth}
          onClick={() => setMonth(addMonths(shown, -1))}
        >
          <ChevronLeft aria-hidden className="size-5" />
        </MonthButton>
        <span
          aria-live="polite"
          className="font-display text-[17px] font-semibold first-letter:uppercase"
        >
          {format.day(`${shown}-01`, { month: 'long', year: 'numeric' })}
        </span>
        <MonthButton
          label={t('reservation.day.next')}
          disabled={shown >= lastMonth}
          onClick={() => setMonth(addMonths(shown, 1))}
        >
          <ChevronRight aria-hidden className="size-5" />
        </MonthButton>
      </div>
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
          return (
            <button
              key={date}
              ref={date === (value || focusDay) ? focusRef : undefined}
              type="button"
              disabled={!isBookable(date)}
              aria-pressed={date === value}
              aria-label={isToday ? t('reservation.day.today', { day: name }) : name}
              onClick={() => onSelect(date)}
              className={cn(
                'h-11 min-w-0 rounded-[10px] border border-transparent text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-35 aria-pressed:bg-sel-bg aria-pressed:text-sel-ink',
                isToday && 'border-ink',
              )}
            >
              {Number(date.slice(8))}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{t('reservation.day.hint')}</p>
    </div>
  );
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
