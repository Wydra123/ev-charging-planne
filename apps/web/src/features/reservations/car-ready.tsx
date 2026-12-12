import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';

/** Whether the form can book: a term is missing, the API refused the term, or all is set. */
export type CarReadiness = 'waiting' | 'blocked' | 'ready';

/**
 * The little car above „Zarezerwuj” in the design `Rezerwacja`: grey while the term is incomplete
 * or refused, in the accent and driven up to the charger once the reservation can be made.
 */
export function CarReady({ readiness }: { readiness: CarReadiness }) {
  const { t } = useTranslation();
  const ready = readiness === 'ready';
  return (
    <div className="flex items-center gap-3.5 rounded-lg bg-chip px-3.5 py-2.5">
      <svg width="104" height="44" viewBox="0 0 180 72" aria-hidden="true" className="shrink-0">
        <rect
          x="160"
          y="10"
          width="16"
          height="54"
          rx="5"
          className={cn(
            'transition-[fill] duration-500',
            ready ? 'fill-ink' : 'fill-[#CFCBC2] dark:fill-[#3A3F48]',
          )}
        />
        <rect
          x="163"
          y="16"
          width="10"
          height="7"
          rx="2"
          className={cn('transition-[fill] duration-500', ready ? 'fill-cta' : 'fill-chip')}
        />
        <g
          className="transition-transform duration-700 ease-[cubic-bezier(.2,.8,.2,1)]"
          style={{ transform: `translateX(${ready ? 14 : 0}px)` }}
        >
          <g transform="translate(0 10) scale(.82)">
            <path
              d="M0 48 Q0 36 12 34 L34 30 Q48 12 70 10 L104 10 Q122 10 134 28 L150 32 Q160 34 160 46 L160 54 Q160 58 156 58 L4 58 Q0 58 0 54 Z"
              strokeWidth="2"
              className={cn(
                'stroke-ink transition-[fill] duration-500',
                ready ? 'fill-cta' : 'fill-[#A9ACB2] dark:fill-[#4A4E56]',
              )}
            />
            <path d="M44 30 Q55 17 70 17 L98 17 Q110 17 120 30 Z" fill="#0E1013" />
            <circle
              cx="36"
              cy="58"
              r="12"
              fill="#0E1013"
              strokeWidth="3"
              className="stroke-surface"
            />
            <circle
              cx="126"
              cy="58"
              r="12"
              fill="#0E1013"
              strokeWidth="3"
              className="stroke-surface"
            />
          </g>
        </g>
      </svg>
      <span className="text-sm font-semibold">{t(`reservation.car.${readiness}`)}</span>
    </div>
  );
}
