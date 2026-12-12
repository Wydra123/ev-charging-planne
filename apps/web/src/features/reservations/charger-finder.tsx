import { LocateFixed } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import type { GeolocationState } from './use-geolocation';

/**
 * The box above the charger list in the design: the visitor's location (asked for only on the
 * button, D-188), what it found, the map (D-189) and the promise that the location stays in the
 * browser.
 */
export function ChargerFinder({
  location,
  nearest,
  onLocate,
  onTurnOff,
  map,
}: {
  location: GeolocationState;
  /** The nearest charger's city and distance, once the location is known. */
  nearest: { city: string; km: number } | undefined;
  onLocate: () => void;
  onTurnOff: () => void;
  map: ReactNode;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const on = location.status === 'on';
  const asking = location.status === 'asking';

  const text =
    location.status === 'on'
      ? location.inUk && nearest
        ? t('reservation.location.found', {
            city: nearest.city,
            km: format.number(Math.round(nearest.km)),
          })
        : t('reservation.location.outsideUk')
      : t(`reservation.location.${location.status}`);

  return (
    <div className="mb-2.5 overflow-hidden rounded-[14px] border border-line bg-sea">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-2.5 pr-2.5 pl-3.5">
        <p
          aria-live="polite"
          className={cn(
            'min-w-0 flex-[1_1_160px] text-[13px] leading-snug',
            on ? 'text-ink' : 'text-muted-foreground',
          )}
        >
          {text}
        </p>
        {/* aria-disabled while asking: the focus stays on the button that was pressed. */}
        <button
          type="button"
          aria-disabled={asking}
          onClick={asking ? undefined : on ? onTurnOff : onLocate}
          className={cn(
            'inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border pr-3.5 pl-2.5 text-sm font-semibold aria-disabled:opacity-70',
            on ? 'border-line bg-transparent text-ink' : 'border-ink bg-ink text-bg',
          )}
        >
          <LocateFixed aria-hidden className="size-4.5" />
          {on
            ? t('reservation.location.turnOff')
            : asking
              ? t('reservation.location.searching')
              : t('reservation.location.use')}
        </button>
      </div>
      {map}
      <p className="px-3.5 pt-1.5 pb-2.5 text-xs text-muted-foreground">
        {t('reservation.location.privacy')}
      </p>
    </div>
  );
}
