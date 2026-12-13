import type { TrafficHour } from '@ev/shared';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import { trafficBars, trafficPeaks } from './traffic-bars';

/** Hours labelled under the chart: the first, every sixth and the current one. */
const LABELLED = [0, 6, 12, 18, 23];

/**
 * „Ruch API — ostatnie 24 h” (design `Admin`): requests per UTC hour with their errors on top,
 * 20 times taller; the current hour is drawn apart. Each bar has a tooltip, the whole chart a text
 * alternative with its peaks.
 */
export function TrafficChart({ hours }: { hours: readonly TrafficHour[] }) {
  const { t } = useTranslation();
  const format = useFormat();
  const bars = trafficBars(hours);
  const { busiest, mostErrors } = trafficPeaks(bars);
  const hourOf = (instant: string) =>
    format.dateTime(instant, { timeZone: 'UTC', hour: '2-digit', minute: '2-digit' });

  const summary = [
    t('admin.traffic.summary'),
    busiest
      ? t('admin.traffic.busiest', {
          requests: format.number(busiest.requests),
          hour: hourOf(busiest.hour),
        })
      : t('admin.traffic.quiet'),
    ...(mostErrors
      ? [
          t('admin.traffic.mostErrors', {
            errors: mostErrors.errors,
            hour: hourOf(mostErrors.hour),
          }),
        ]
      : []),
  ].join(' ');

  return (
    <section
      aria-labelledby="admin-traffic"
      className="flex min-w-0 flex-[2_1_520px] flex-col gap-3 rounded-2xl border border-line bg-surface px-5 py-4.5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="admin-traffic" className="font-display text-[19px] font-semibold">
          {t('admin.traffic.title')}
        </h2>
        <span aria-hidden="true" className="flex gap-3.5 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] bg-[#2F9C85]" />
            {t('admin.traffic.requests')}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] bg-[#C93428]" />
            {t('admin.traffic.errors')}
          </span>
        </span>
      </div>
      <div
        role="img"
        aria-label={summary}
        className="flex min-h-60 flex-auto items-end gap-1 border-b border-line pt-1.5"
      >
        {bars.map((bar) => (
          <span
            key={bar.hour}
            title={t('admin.traffic.bar', {
              hour: hourOf(bar.hour),
              requests: format.number(bar.requests),
              errors: bar.errors,
            })}
            className="flex h-full min-w-0 flex-[1_1_0] flex-col justify-end gap-0.5"
          >
            {bar.errors > 0 && (
              <span
                className="block min-h-0.5 rounded-t-[3px] bg-[#C93428]"
                style={{ height: `${bar.errorsPct}%` }}
              />
            )}
            <span
              className={cn('block rounded-t-[3px]', bar.current ? 'bg-[#D4F75A]' : 'bg-[#2F9C85]')}
              style={{ height: `${bar.requestsPct}%` }}
            />
          </span>
        ))}
      </div>
      <div
        aria-hidden="true"
        className="flex justify-between font-mono text-[11px] text-muted-foreground"
      >
        {LABELLED.flatMap((index) => {
          const bar = bars[index];
          return bar ? [<span key={bar.hour}>{hourOf(bar.hour)}</span>] : [];
        })}
      </div>
    </section>
  );
}
