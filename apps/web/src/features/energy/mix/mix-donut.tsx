import type { DayMix } from '@ev/shared';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';
import { FUEL_COLORS } from '@/shared/ui/fuel-colors';

import { donutGradient, turbineSeconds } from './mix-shares';

const BLADE = 'M0 0 L-2.4 -25 Q0 -29 2.4 -25 Z';

/**
 * The day's mix as a ring of fuels with a wind turbine inside, turning faster the windier the day.
 * A CSS gradient rather than a chart library: one static ring needs no axes or tooltips.
 */
export function MixDonut({ day }: { day: DayMix }) {
  const { t } = useTranslation();
  const format = useFormat();
  const gradient = donutGradient(day.fuels);
  const wind = day.fuels.wind ?? 0;

  return (
    <div
      role="img"
      aria-label={
        gradient && day.cleanShare !== null
          ? t('mix.day.chart', {
              clean: format.percent(day.cleanShare),
              wind: format.percent(wind),
            })
          : t('mix.day.chartEmpty')
      }
      title={gradient ? t('mix.day.turbineHint') : undefined}
      className="relative aspect-square w-[220px] max-w-full animate-pop rounded-full bg-chip"
      style={gradient ? { backgroundImage: gradient } : undefined}
    >
      <div className="absolute inset-[30px] flex items-center justify-center rounded-full bg-surface">
        <svg
          aria-hidden="true"
          viewBox="-33 -33 66 66"
          className="aspect-square w-[104px] max-w-full"
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="31"
            strokeWidth="2.2"
            strokeLinecap="round"
            className="stroke-muted-foreground"
          />
          <g
            className={cn(
              'origin-center fill-ink [transform-box:fill-box]',
              gradient && 'animate-turbine',
            )}
            style={{ animationDuration: `${turbineSeconds(wind)}s` }}
          >
            {/* Keeps the blades' box square, so they turn around the hub. */}
            <circle r="29" fill="none" />
            <path d={BLADE} />
            <path d={BLADE} transform="rotate(120)" />
            <path d={BLADE} transform="rotate(240)" />
          </g>
          <circle r="3.2" fill={FUEL_COLORS.wind} />
        </svg>
      </div>
    </div>
  );
}
