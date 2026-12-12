import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { ApiError, isConnectionError } from '@/lib/api/errors';
import { PageHeader } from '@/shared/ui/page-header';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

import { ForecastError, StaleNote } from '../forecast-states';
import { ForecastChart } from './forecast-chart';
import { HoursPicker } from './hours-picker';
import { useBestWindow, useChargingHours } from './use-best-window';
import { WindowResult } from './window-result';

const UK_TIME = { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' } as const;

/** The cleanest time to charge for 1–6 hours within the next 48 hours (R-FE-2). */
export function WindowPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('nav.window'));
  const format = useFormat();
  const [hours, setHours] = useChargingHours();
  const query = useBestWindow(hours);

  const lead = [
    t('window.lead.horizon'),
    query.data &&
      t('window.lead.fetchedAt', { time: format.dateTime(query.data.generatedAt, UK_TIME) }),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="flex flex-col gap-7">
      <PageHeader eyebrow={t('window.eyebrow')} title={t('window.title')} lead={lead} />
      {query.data?.stale && <StaleNote generatedAt={query.data.generatedAt} />}
      <div className="flex flex-wrap items-stretch gap-6">
        <HoursPicker hours={hours} onChange={setHours} />
        <div className="flex min-w-0 flex-[2_1_520px] flex-col">
          <WindowOutcome hours={hours} query={query} />
        </div>
      </div>
      <ForecastChart chargingWindow={query.data?.window} />
    </div>
  );
}

/** What stands next to the picker: the window, or why there is none to show. */
function WindowOutcome({
  hours,
  query,
}: {
  hours: number;
  query: ReturnType<typeof useBestWindow>;
}) {
  if (query.data) {
    // The window of the hours asked for, or the last one while those are loading.
    return <WindowResult chargingWindow={query.data.window} updating={query.isPlaceholderData} />;
  }
  if (!query.isError) {
    return <WindowLoading />;
  }
  // Without a connection the banner above the page explains and retries (D-163).
  if (isConnectionError(query.error)) {
    return null;
  }
  if (query.error instanceof ApiError && query.error.code === 'INSUFFICIENT_DATA') {
    return <NoWindow hours={hours} />;
  }
  return (
    <ForecastError
      error={query.error}
      retrying={query.isFetching}
      onRetry={() => void query.refetch()}
    />
  );
}

/** Not in the design: the result card's shape in a pulsing chip colour until the window arrives. */
function WindowLoading() {
  const { t } = useTranslation();

  return (
    <div role="status" className="min-h-[260px] flex-1 animate-pulse rounded-2xl bg-chip">
      <span className="sr-only">{t('window.loading')}</span>
    </div>
  );
}

/**
 * Not in the design: the forecast does not reach that many hours in a row (`INSUFFICIENT_DATA`,
 * D-15). Fewer hours may still fit, so the picker next to it stays the way out.
 */
function NoWindow({ hours }: { hours: number }) {
  const { t } = useTranslation();

  return (
    <div
      role="alert"
      className="flex flex-1 flex-col gap-1 rounded-2xl border border-line bg-surface p-6"
    >
      <h2 className="font-display text-[22px] font-semibold">
        {t('window.insufficient.title', { hours })}
      </h2>
      <p className="text-muted-foreground">{t('window.insufficient.text')}</p>
    </div>
  );
}
