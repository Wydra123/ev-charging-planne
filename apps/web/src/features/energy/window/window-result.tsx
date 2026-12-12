import type { ChargingWindow } from '@ev/shared';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { reservationPath } from '@/features/reservations/reservation-link';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';
import { Button } from '@/shared/ui/button';

import { differsFromUk, UK_TIME_ZONE, ukZoneName, visitorTimeZone, zoneName } from '../uk-zone';

const TIME = { hour: '2-digit', minute: '2-digit' } as const;
const DAY = { weekday: 'short', day: 'numeric', month: 'numeric' } as const;

/**
 * The design's dark card with the cleanest window: its length, start, end and clean share, and the
 * way on to book it. Times are the visitor's; when their clock differs from the UK's, each end
 * adds the UK time (D-32).
 * The card is a live region, so a screen reader hears the new window after another pick.
 */
export function WindowResult({
  chargingWindow,
  updating,
  gain,
}: {
  chargingWindow: ChargingWindow;
  /** The window of the previous pick, shown dimmed while the new one loads. */
  updating: boolean;
  /** Percentage points over charging at once (D-185), when known. */
  gain?: number;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const visitorZone = visitorTimeZone();
  const showUk = differsFromUk([chargingWindow.start, chargingWindow.end], visitorZone);

  return (
    <div
      aria-live="polite"
      aria-busy={updating}
      className={cn(
        'flex flex-1 flex-col gap-5.5 rounded-2xl border border-line bg-hero p-7 text-hero-ink transition-opacity',
        updating && 'opacity-70',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <span className="rounded-full bg-cta px-3 py-1.5 text-[13px] font-bold tracking-[0.02em] text-cta-ink uppercase">
          {t('window.result.badge', { hours: chargingWindow.hours })}
        </span>
        <span className="font-mono text-xs opacity-80">
          {showUk
            ? t('window.result.zoneLocal', {
                zone: zoneName(chargingWindow.start, visitorZone) ?? visitorZone,
              })
            : t('window.result.zoneUk', { zone: ukZoneName(chargingWindow.start) ?? UK_TIME_ZONE })}
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-x-7 gap-y-4">
        <WindowEdge
          label={t('window.result.start')}
          instant={chargingWindow.start}
          showUk={showUk}
        />
        <ArrowRight aria-hidden="true" className="mb-7.5 size-9 opacity-70" />
        <WindowEdge label={t('window.result.end')} instant={chargingWindow.end} showUk={showUk} />
        <div className="ml-auto text-right">
          <p className="font-display text-[64px] leading-none font-bold tracking-[-0.03em] text-hero-accent">
            {format.percent(chargingWindow.cleanShare)}
          </p>
          <p className="mt-1 text-[15px] opacity-85">
            {t('window.result.cleanShare')}
            {gain !== undefined && (
              <>
                <br />
                {t('window.result.gain', {
                  // Never below zero: the window at once is one of those the cleanest is picked from.
                  gain: format.number(Math.max(0, gain), {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  }),
                })}
              </>
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button asChild className="rounded-xl">
          <Link to={reservationPath({ start: chargingWindow.start, hours: chargingWindow.hours })}>
            {t('window.result.book')}
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
        {/* Keeps the length picked here; the day and the hour are the visitor's to choose. */}
        <Button
          asChild
          variant="outline"
          className="rounded-xl border-hero-ink/30 text-hero-ink hover:bg-hero-ink/10"
        >
          <Link to={reservationPath({ hours: chargingWindow.hours })}>
            {t('window.result.otherTime')}
          </Link>
        </Button>
      </div>
    </div>
  );
}

function WindowEdge({
  label,
  instant,
  showUk,
}: {
  label: string;
  instant: string;
  showUk: boolean;
}) {
  const { t } = useTranslation();
  const format = useFormat();

  return (
    <div>
      <p className="text-[13px] tracking-[0.06em] uppercase opacity-80">{label}</p>
      <p className="mt-0.5 font-display text-[40px] leading-[1.05] font-semibold">
        {format.dateTime(instant, TIME)}
      </p>
      <p className="mt-0.5 text-[15px] opacity-85">{format.dateTime(instant, DAY)}</p>
      {showUk && (
        <p className="mt-0.5 text-[13px] opacity-80">
          {t('window.result.inUk', {
            day: format.dateTime(instant, { ...DAY, timeZone: UK_TIME_ZONE }),
            time: format.dateTime(instant, { ...TIME, timeZone: UK_TIME_ZONE }),
          })}
        </p>
      )}
    </div>
  );
}
