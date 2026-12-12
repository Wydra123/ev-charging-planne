import type { DayMix } from '@ev/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type PointerEvent, type ReactNode, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';
import { Button } from '@/shared/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';

import { DayMixPanel } from './day-mix-panel';
import { shareScale } from './intraday-bars';
import type { DayNames } from './use-day-names';

/** How far a finger has to move sideways on the panel to switch the day. */
const SWIPE_PX = 50;

/**
 * The design's day switcher: a tab per day, arrows, swiping, and the days side by side on a track
 * that slides to the chosen one. Every day stays rendered for the slide; the hidden ones are inert,
 * so neither the keyboard nor a screen reader lands in them.
 */
export function DayMixCard({
  days,
  names,
  cleanestDate,
  selected,
  onSelect,
}: {
  days: readonly DayMix[];
  names: readonly DayNames[];
  cleanestDate: string | null;
  selected: number;
  onSelect: (index: number) => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const swipeStart = useRef<number | null>(null);
  const last = days.length - 1;
  const go = (index: number) => onSelect(Math.min(last, Math.max(0, index)));
  // One scale for every day's intraday bars, so the tabs compare at a glance.
  const scale = shareScale(days);

  const endSwipe = (event: PointerEvent) => {
    if (swipeStart.current === null) return;
    const distance = event.clientX - swipeStart.current;
    swipeStart.current = null;
    if (distance <= -SWIPE_PX) go(selected + 1);
    if (distance >= SWIPE_PX) go(selected - 1);
  };

  return (
    <section
      aria-label={t('mix.picker.section')}
      className="flex flex-col gap-4.5 rounded-2xl border border-line bg-surface p-6"
    >
      <Tabs value={String(selected)} onValueChange={(value) => go(Number(value))}>
        <div className="mb-4.5 flex flex-wrap items-center justify-between gap-3">
          <TabsList
            aria-label={t('mix.picker.label')}
            className="flex flex-wrap gap-2 rounded-none bg-transparent p-0"
          >
            {days.map((day, index) => (
              <TabsTrigger
                key={day.date}
                value={String(index)}
                className="group flex min-h-14 items-center gap-3.5 rounded-[14px] border border-line px-4 py-2 text-left font-normal text-ink transition-colors data-[state=active]:border-sel-bg data-[state=active]:bg-sel-bg data-[state=active]:text-sel-ink data-[state=active]:shadow-none"
              >
                <span>
                  <span className="block text-[15px] font-semibold">{names[index]?.relative}</span>
                  <span className="block text-xs opacity-80">{names[index]?.long}</span>
                </span>
                <span className="font-display text-lg font-bold">
                  {day.cleanShare === null ? '—' : format.percent(day.cleanShare)}
                </span>
                {day.date === cleanestDate && (
                  <span
                    role="img"
                    aria-label={t('mix.picker.cleanest')}
                    className="size-2.5 rounded-full bg-cta ring-1 ring-current ring-offset-2 ring-offset-surface group-data-[state=active]:ring-offset-sel-bg"
                  />
                )}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="flex gap-2 max-desktop:w-full max-desktop:justify-center">
            <DayArrow
              label={t('mix.picker.previous')}
              disabled={selected === 0}
              onClick={() => go(selected - 1)}
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
            </DayArrow>
            <DayArrow
              label={t('mix.picker.next')}
              disabled={selected === last}
              onClick={() => go(selected + 1)}
            >
              <ChevronRight aria-hidden="true" className="size-5" />
            </DayArrow>
          </div>
        </div>

        <div
          className="touch-pan-y overflow-hidden"
          onPointerDown={(event) => {
            swipeStart.current = event.clientX;
          }}
          onPointerUp={endSwipe}
          onPointerCancel={() => {
            swipeStart.current = null;
          }}
        >
          <div
            className="flex transition-transform duration-550 ease-[cubic-bezier(.2,.8,.2,1)]"
            style={{ transform: `translateX(-${selected * 100}%)` }}
          >
            {days.map((day, index) => {
              const dayNames = names[index];
              const hidden = index !== selected;
              return (
                dayNames && (
                  <TabsContent
                    key={day.date}
                    value={String(index)}
                    forceMount
                    inert={hidden}
                    aria-hidden={hidden}
                    className="min-w-0 flex-[0_0_100%] px-0.5 py-1"
                  >
                    <DayMixPanel
                      day={day}
                      names={dayNames}
                      cleanest={day.date === cleanestDate}
                      scale={scale}
                    />
                  </TabsContent>
                )
              );
            })}
          </div>
        </div>
      </Tabs>

      <div aria-hidden="true" className="flex justify-center gap-1.5">
        {days.map((day, index) => (
          <span
            key={day.date}
            className={cn(
              'h-2 rounded-full transition-[width,background-color] duration-300',
              index === selected ? 'w-7 bg-ink' : 'w-2 bg-line',
            )}
          />
        ))}
      </div>
    </section>
  );
}

/** A 48 px arrow; at the end of the days it stays focusable (aria-disabled), like D-163's button. */
function DayArrow({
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
    <Button
      variant="outline"
      size="icon"
      aria-label={label}
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className="size-12 rounded-lg aria-disabled:cursor-default aria-disabled:opacity-35 aria-disabled:hover:bg-transparent"
    >
      {children}
    </Button>
  );
}
