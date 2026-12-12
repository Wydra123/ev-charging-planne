import { History } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { ApiError } from '@/lib/api/errors';
import { Button } from '@/shared/ui/button';

const UK_TIME = { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' } as const;

/** The API serves its last forecast while Carbon Intensity API is down (D-16); say how old it is. */
export function StaleNote({ generatedAt }: { generatedAt: string }) {
  const { t } = useTranslation();
  const format = useFormat();

  return (
    <p className="flex items-start gap-3 rounded-xl bg-warn-bg px-5 py-4 text-warn-ink">
      <History aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      {t('energy.stale', {
        date: format.dateTime(generatedAt, {
          day: 'numeric',
          month: 'long',
          timeZone: 'Europe/London',
        }),
        time: format.dateTime(generatedAt, UK_TIME),
      })}
    </p>
  );
}

/**
 * Not in the design: a card in the pages' style saying why the forecast is missing, with a new try.
 * An outage of Carbon Intensity API has its own words; a lost connection is the banner's (D-163).
 */
export function ForecastError({
  error,
  retrying,
  onRetry,
}: {
  error: Error;
  retrying: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const upstream = error instanceof ApiError && error.code === 'UPSTREAM_UNAVAILABLE';

  return (
    <div className="flex flex-col items-start gap-4 rounded-2xl border border-line bg-surface p-6">
      <div role="alert" className="flex flex-col gap-1">
        <h2 className="font-display text-[22px] font-semibold">
          {upstream ? t('energy.error.upstreamTitle') : t('energy.error.title')}
        </h2>
        <p className="text-muted-foreground">
          {upstream ? t('energy.error.upstream') : t('energy.error.generic')}
        </p>
      </div>
      {/* aria-disabled, not disabled: a disabled button would drop the focus of whoever clicked. */}
      <Button
        variant="outline"
        size="sm"
        aria-disabled={retrying}
        onClick={retrying ? undefined : onRetry}
        className="aria-disabled:cursor-default aria-disabled:opacity-60"
      >
        {retrying ? t('energy.error.retrying') : t('energy.error.retry')}
      </Button>
    </div>
  );
}
