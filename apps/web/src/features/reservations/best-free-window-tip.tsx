import { Zap } from 'lucide-react';
import { useId } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { UK_TIME_ZONE } from '@/features/energy/uk-zone';
import { useFormat } from '@/i18n/format';

import { termIn } from './term-in';
import { useBestFreeWindow } from './use-best-free-window';

export function BestFreeWindowTip({
  chargerId,
  hours,
  onUse,
}: {
  chargerId: string | undefined;
  hours: number | undefined;
  onUse: (start: string) => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const textId = useId();
  const query = useBestFreeWindow(chargerId, hours);

  if (!query.data || chargerId === undefined || hours === undefined) {
    return null;
  }
  const { window } = query.data;
  const term = termIn(format, window.start, window.end, UK_TIME_ZONE);

  return (
    <div className="flex items-center gap-3 rounded-xl border border-dashed border-line px-3.5 py-3 text-sm">
      <Zap aria-hidden="true" className="size-5 shrink-0 text-clean" />
      <span id={textId} className="min-w-0 flex-auto">
        <Trans
          i18nKey="reservation.tip.text"
          values={{ hours, ...term, share: format.percent(window.cleanShare, 0) }}
          components={{ strong: <strong />, share: <span className="font-bold text-clean" /> }}
        />
      </span>
      <button
        type="button"
        aria-describedby={textId}
        onClick={() => onUse(window.start)}
        className="min-h-9 shrink-0 rounded-full border border-line px-3 text-[13px] font-semibold"
      >
        {t('reservation.tip.use')}
      </button>
    </div>
  );
}
