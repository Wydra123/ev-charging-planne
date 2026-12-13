import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { ApiError, isConnectionError } from '@/lib/api/errors';
import { PageHeader } from '@/shared/ui/page-header';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

import { ForecastError, StaleNote } from '../forecast-states';
import { useNow } from '../use-now';
import { chargeNow } from './charge-now';
import { ForecastChart } from './forecast-chart';
import { HoursPicker } from './hours-picker';
import { useBestWindow, useChargingHours } from './use-best-window';
import { useEnergySlots } from './use-energy-slots';
import { WindowResult } from './window-result';

const UK_TIME = { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' } as const;

export function WindowPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('nav.window'));
  const format = useFormat();
  const [hours, setHours] = useChargingHours();
  const query = useBestWindow(hours);
  const slots = useEnergySlots();
  const now = useNow();
  const best = query.isPlaceholderData ? undefined : query.data?.window;
  const atOnce = slots.data ? chargeNow(slots.data.slots, hours, now) : null;
  const comparison = best && atOnce ? { now: atOnce, best } : undefined;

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
        <HoursPicker hours={hours} onChange={setHours} comparison={comparison} />
        <div className="flex min-w-0 flex-[2_1_520px] flex-col">
          <WindowOutcome
            hours={hours}
            query={query}
            gain={comparison && comparison.best.cleanShare - comparison.now.cleanShare}
          />
        </div>
      </div>
      <ForecastChart chargingWindow={query.data?.window} />
    </div>
  );
}

function WindowOutcome({
  hours,
  query,
  gain,
}: {
  hours: number;
  query: ReturnType<typeof useBestWindow>;
  gain: number | undefined;
}) {
  if (query.data) {
    return (
      <WindowResult
        chargingWindow={query.data.window}
        updating={query.isPlaceholderData}
        gain={gain}
      />
    );
  }
  if (!query.isError) {
    return <WindowLoading />;
  }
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

function WindowLoading() {
  const { t } = useTranslation();

  return (
    <div role="status" className="min-h-[260px] flex-1 animate-pulse rounded-2xl bg-chip">
      <span className="sr-only">{t('window.loading')}</span>
    </div>
  );
}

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
