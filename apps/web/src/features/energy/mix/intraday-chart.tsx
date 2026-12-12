import type { DayMix } from '@ev/shared';
import { Trans, useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import { useNow } from '../use-now';
import { type IntradayBar, intradayChart, type ShareScale } from './intraday-bars';

const UK_TIME = { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' } as const;

/** Each bar starts to rise this long after the one before it, as in the design. */
const RISE_STEP_MS = 10;

/**
 * „W ciągu dnia”: a bar per half-hour of the UK day, taller and greener the cleaner it is, the
 * cleanest one in ink, half-hours without a forecast hatched and a „teraz” line on today. Plain
 * boxes rather than a chart library, like the donut (D-165).
 */
export function IntradayChart({ day, scale }: { day: DayMix; scale: ShareScale }) {
  const { t } = useTranslation();
  const format = useFormat();
  const chart = intradayChart(day, scale, useNow());

  // A day without data has no chart; the panel says why instead.
  if (chart.best === null) {
    return null;
  }

  const best = {
    time: format.dateTime(chart.best.from, UK_TIME),
    share: format.percent(chart.best.cleanShare),
  };

  return (
    <div>
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-1.5">
        <h3 className="text-[15px] font-bold">{t('mix.intraday.title')}</h3>
        <span className="text-[13px] text-muted-foreground">
          <Trans
            i18nKey="mix.intraday.best"
            values={best}
            components={{ strong: <strong className="text-ink" /> }}
          />
        </span>
      </div>

      <div className="relative h-[104px]">
        <div
          role="img"
          aria-label={t('mix.intraday.chart', best)}
          className="absolute inset-0 flex items-end gap-0.5"
        >
          {chart.bars.map((bar, index) => (
            <Bar key={bar.from} bar={bar} index={index} />
          ))}
        </div>
        {chart.now !== null && (
          <div
            aria-hidden="true"
            className="absolute -top-1 bottom-0 w-0.5 bg-ink"
            style={{ left: `${chart.now * 100}%` }}
          >
            <span className="absolute -top-0.5 left-1.5 text-[11px] font-bold whitespace-nowrap">
              {t('mix.intraday.now')}
            </span>
          </div>
        )}
        {chart.forecastEnd !== null && (
          <p className="absolute top-2 right-2 text-xs font-semibold text-warn-ink">
            {t('mix.intraday.forecastEnd', { time: format.dateTime(chart.forecastEnd, UK_TIME) })}
          </p>
        )}
      </div>

      <div
        aria-hidden="true"
        className="relative mt-1.5 h-4 font-mono text-[11px] text-muted-foreground"
      >
        {chart.ticks.map(({ label, position }) => (
          <span
            key={label}
            className={cn(
              'absolute top-0',
              // The first and the last label stay inside the chart's edges, the others centre.
              position === 0 ? '' : position === 1 ? '-translate-x-full' : '-translate-x-1/2',
            )}
            style={{ left: `${position * 100}%` }}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

function Bar({ bar, index }: { bar: IntradayBar; index: number }) {
  const rise = { animationDelay: `${index * RISE_STEP_MS}ms` };
  const className = 'flex-1 origin-bottom animate-rise rounded-[3px]';

  if (bar.kind === 'missing') {
    return (
      <span
        className={cn(
          className,
          'h-full bg-[image:repeating-linear-gradient(135deg,transparent_0_3px,var(--hatch)_3px_5px)]',
        )}
        style={rise}
      />
    );
  }

  return (
    <span
      className={cn(className, bar.best && 'bg-ink')}
      style={{
        ...rise,
        height: `${bar.height * 100}%`,
        // The design's heat scale; both ends change with dark mode, not with the theme.
        backgroundColor: bar.best
          ? undefined
          : `color-mix(in srgb, var(--heat-hi) ${Math.round(bar.intensity * 100)}%, var(--heat-lo))`,
      }}
    />
  );
}
