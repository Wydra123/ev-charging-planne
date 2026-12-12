import type { ChargingWindow } from '@ev/shared';
import { useTranslation } from 'react-i18next';

import { halfHourAt } from '@/features/energy/half-hour-at';
import { differsFromUk, UK_TIME_ZONE, visitorTimeZone } from '@/features/energy/uk-zone';
import { useEnergyMix } from '@/features/energy/use-energy-mix';
import { useNow } from '@/features/energy/use-now';
import { DEFAULT_HOURS, useBestWindow } from '@/features/energy/window/use-best-window';
import { useFormat } from '@/i18n/format';

const CHIP = 'inline-flex items-center gap-2 rounded-full bg-hero-ink/10 px-3 py-1.5 text-sm';
const TIME = { hour: '2-digit', minute: '2-digit' } as const;

/**
 * The design's two live figures under the sign-in screen's text: the clean share of the current
 * half-hour and the cleanest window of the default length. A figure the API cannot give right now
 * is left out rather than explained: the panel is about the app, not a page of data.
 */
export function LiveFigures() {
  const { t } = useTranslation();
  const format = useFormat();
  const now = useNow();
  const mix = useEnergyMix();
  const best = useBestWindow(DEFAULT_HOURS);
  const current = mix.data ? halfHourAt(mix.data.days, now) : null;
  const chargingWindow = best.data?.window;

  if (!current && !chargingWindow) {
    return null;
  }

  return (
    <ul className="flex flex-wrap gap-2.5">
      {current && (
        <li className={CHIP}>
          <span aria-hidden="true" className="size-2 animate-glow rounded-full bg-hero-accent" />
          {t('login.live.now', { share: format.percent(current.cleanShare) })}
        </li>
      )}
      {chargingWindow && <WindowChip chargingWindow={chargingWindow} />}
    </ul>
  );
}

/** The window in the visitor's time, with the UK's in brackets when the clocks differ (D-32). */
function WindowChip({ chargingWindow }: { chargingWindow: ChargingWindow }) {
  const { t } = useTranslation();
  const format = useFormat();
  const { start, end } = chargingWindow;
  const times = {
    day: format.dateTime(start, { weekday: 'short' }),
    from: format.dateTime(start, TIME),
    to: format.dateTime(end, TIME),
  };

  return (
    <li className={CHIP}>
      {differsFromUk([start, end], visitorTimeZone())
        ? t('login.live.windowUk', {
            ...times,
            ukFrom: format.dateTime(start, { ...TIME, timeZone: UK_TIME_ZONE }),
            ukTo: format.dateTime(end, { ...TIME, timeZone: UK_TIME_ZONE }),
          })
        : t('login.live.window', times)}
    </li>
  );
}
