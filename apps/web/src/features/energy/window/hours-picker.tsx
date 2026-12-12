import type { ChargingWindow } from '@ev/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';

import type { ChargeNow } from './charge-now';

const HOUR_OPTIONS = [1, 2, 3, 4, 5, 6] as const;
const TIME = { hour: '2-digit', minute: '2-digit' } as const;

/**
 * „Ile godzin ładowania?”: whole hours from 1 to 6 as a row of pressed / not pressed buttons, and
 * below them charging at once against the cleanest window, when both are known (D-185).
 */
export function HoursPicker({
  hours,
  onChange,
  comparison,
}: {
  hours: number;
  onChange: (hours: number) => void;
  comparison: { now: ChargeNow; best: ChargingWindow } | undefined;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const headingId = useId();

  return (
    <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-4.5 rounded-2xl border border-line bg-surface p-6">
      <div>
        <h2 id={headingId} className="font-display text-[22px] font-semibold">
          {t('window.hours.title')}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{t('window.hours.hint')}</p>
      </div>
      <div role="group" aria-labelledby={headingId} className="grid grid-cols-6 gap-2">
        {HOUR_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === hours}
            onClick={() => onChange(option)}
            className="min-h-13 rounded-xl border border-line font-display text-lg font-semibold transition-colors aria-pressed:border-sel-bg aria-pressed:bg-sel-bg aria-pressed:text-sel-ink"
          >
            {t('window.hours.option', { hours: option })}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2.5 border-t border-line pt-4">
        {comparison && (
          <dl className="flex flex-col gap-2.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">
                {t('window.hours.now', {
                  from: format.dateTime(comparison.now.start, TIME),
                  to: format.dateTime(comparison.now.end, TIME),
                })}
              </dt>
              <dd className="font-semibold tabular-nums">
                {format.percent(comparison.now.cleanShare)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t('window.hours.best')}</dt>
              <dd className="font-bold text-clean tabular-nums">
                {format.percent(comparison.best.cleanShare)}
              </dd>
            </div>
          </dl>
        )}
        <p
          className={
            comparison
              ? 'mt-1 text-[13px] text-muted-foreground'
              : 'text-[13px] text-muted-foreground'
          }
        >
          {t('window.hours.note')}
        </p>
      </div>
    </div>
  );
}
