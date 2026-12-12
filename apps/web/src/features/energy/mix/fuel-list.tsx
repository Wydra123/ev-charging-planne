import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';
import { FUEL_COLORS } from '@/shared/ui/fuel-colors';

import type { FuelShare } from './mix-shares';

const ONE_DECIMAL = { minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;

/**
 * One side of the day's mix, e.g. „Czyste źródła 59,4%”, with a bar per fuel. A bar's full length
 * is 100% of the mix, so bars compare across fuels and days at a glance.
 */
export function FuelList({
  title,
  total,
  tone,
  shares,
}: {
  title: ParseKeys;
  total: number;
  tone: 'clean' | 'fossil';
  shares: readonly FuelShare[];
}) {
  const { t } = useTranslation();
  const format = useFormat();

  return (
    <div className="min-w-0 flex-[1_1_220px]">
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h3 className="text-[15px] font-bold">{t(title)}</h3>
        <span
          className={cn('font-bold tabular-nums', tone === 'clean' ? 'text-clean' : 'text-fossil')}
        >
          {format.percent(total)}
        </span>
      </div>
      <ul className="flex flex-col gap-2.5">
        {shares.map(({ fuel, share }) => (
          <li
            key={fuel}
            className="grid grid-cols-[84px_minmax(0,1fr)_52px] items-center gap-2.5 text-sm"
          >
            <span className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-[3px]"
                style={{ backgroundColor: FUEL_COLORS[fuel] }}
              />
              {t(`fuels.${fuel}`)}
            </span>
            <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-chip">
              <span
                className="block h-full origin-left animate-grow rounded-full"
                style={{ width: `${Math.min(share, 100)}%`, backgroundColor: FUEL_COLORS[fuel] }}
              />
            </span>
            <span className="text-right tabular-nums">
              {format.number(share, ONE_DECIMAL)}
              <span className="sr-only">%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
