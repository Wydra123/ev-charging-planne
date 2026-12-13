import type { ChargingWindow } from '@ev/shared';
import { useId } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

import { type Format, useFormat } from '@/i18n/format';

import { UK_TIME_ZONE } from '../uk-zone';
import { type ForecastDay, forecastBars } from './forecast-bars';
import { useEnergySlots } from './use-energy-slots';

const UK_TIME = { hour: '2-digit', minute: '2-digit', timeZone: UK_TIME_ZONE } as const;
/** Bars rise one after another, as in the design. */
const RISE_STEP_MS = 7;

/**
 * „Czysta energia w kolejnych 48 h” (D-183): a bar per half-hour of the forecast, coloured and
 * sized by its clean share, with a band over the picked window that slides to the next one. UK
 * time, like the forecast's days. Without the forecast the card above already says why, so the
 * chart then shows nothing.
 */
export function ForecastChart({ chargingWindow }: { chargingWindow: ChargingWindow | undefined }) {
  const { t } = useTranslation();
  const format = useFormat();
  const titleId = useId();
  const query = useEnergySlots();

  if (query.isError) {
    return null;
  }
  const chart = query.data && forecastBars(query.data.slots, chargingWindow);
  const range = chargingWindow && {
    day: format.dateTime(chargingWindow.start, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: UK_TIME_ZONE,
    }),
    from: format.dateTime(chargingWindow.start, UK_TIME),
    to: format.dateTime(chargingWindow.end, UK_TIME),
  };
  const percent = (value: number) => format.percent(value, 0);

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-[18px] border border-line bg-surface p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id={titleId} className="font-display text-[22px] font-semibold">
            {t('window.chart.title')}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{t('window.chart.lead')}</p>
        </div>
        {chart && (
          <div
            aria-hidden="true"
            className="flex items-center gap-2 text-[13px] text-muted-foreground"
          >
            <span>{percent(chart.scale.min)}</span>
            <span className="h-2.5 w-30 rounded-full bg-linear-to-r from-heat-lo to-heat-hi" />
            <span>{percent(chart.scale.max)}</span>
          </div>
        )}
      </div>

      {!chart ? (
        <div role="status" className="h-[178px] animate-pulse rounded-lg bg-chip">
          <span className="sr-only">{t('window.chart.loading')}</span>
        </div>
      ) : (
        <div
          role="img"
          aria-label={[
            t('window.chart.label', {
              min: percent(chart.scale.min),
              max: percent(chart.scale.max),
            }),
            chart.band && range && t('window.chart.labelWindow', range),
          ]
            .filter(Boolean)
            .join(' ')}
          className="overflow-x-auto"
        >
          <div className="min-w-[760px]">
            <div className="relative h-[178px]">
              {chart.band && range && (
                <div
                  className="absolute inset-y-0 rounded-lg bg-cta-band shadow-[inset_0_0_0_2px_var(--ink)] transition-[left,width] duration-550 ease-[cubic-bezier(.2,.8,.2,1)]"
                  style={{
                    left: `calc(${chart.band.left * 100}% - 2px)`,
                    width: `calc(${chart.band.width * 100}% + 2px)`,
                  }}
                >
                  <span className="absolute top-1 left-1/2 -translate-x-1/2 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-bg">
                    {range.from}–{range.to}
                  </span>
                </div>
              )}
              <span className="absolute top-1 left-0 flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                <span className="size-2 animate-pulse rounded-full bg-clean" />
                {t('window.chart.now')}
              </span>
              <div className="absolute inset-x-0 bottom-0 flex h-[150px] items-end gap-0.5">
                {chart.bars.map((bar, index) => (
                  <span
                    key={bar.from}
                    className={
                      bar.inWindow
                        ? 'flex-1 origin-bottom animate-rise rounded-[3px] bg-ink transition-colors'
                        : 'flex-1 origin-bottom animate-rise rounded-[3px] transition-colors'
                    }
                    style={{
                      height: `${bar.height * 100}%`,
                      animationDelay: `${index * RISE_STEP_MS}ms`,
                      // The design's heat scale, as on the mix page's day chart.
                      backgroundColor: bar.inWindow
                        ? undefined
                        : `color-mix(in srgb, var(--heat-hi) ${Math.round(bar.intensity * 100)}%, var(--heat-lo))`,
                    }}
                  />
                ))}
              </div>
            </div>
            <div className="mt-2 flex font-mono text-xs text-muted-foreground">
              {chart.days.map((day) => (
                <span
                  key={day.from}
                  className="min-w-0 border-l-2 border-line pl-1.5"
                  style={{ flex: `${day.bars} 1 0` }}
                >
                  {dayLabel(t, format, day)}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/** „czw., 10.12 · 00:00–24:00”, „śr., 9.12 · od 14:00” or „pt., 11.12 · do 13:30”. */
function dayLabel(t: TFunction, format: Format, day: ForecastDay) {
  const values = {
    day: format.dateTime(day.from, {
      weekday: 'short',
      day: 'numeric',
      month: 'numeric',
      timeZone: UK_TIME_ZONE,
    }),
    from: format.dateTime(day.from, UK_TIME),
    to: format.dateTime(day.to, UK_TIME),
  };
  if (day.startsAtMidnight && day.endsAtMidnight) {
    return t('window.chart.day.whole', values);
  }
  if (day.endsAtMidnight) {
    return t('window.chart.day.from', values);
  }
  if (day.startsAtMidnight) {
    return t('window.chart.day.to', values);
  }
  return t('window.chart.day.range', values);
}
