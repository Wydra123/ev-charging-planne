import type { DayMix, EnergyMixResponse } from '@ev/shared';
import { History } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { ApiError, isConnectionError } from '@/lib/api/errors';
import { Button } from '@/shared/ui/button';
import { PageHeader } from '@/shared/ui/page-header';

import { useEnergyMix } from '../use-energy-mix';
import { CleanestDayBanner } from './cleanest-day-banner';
import { DayMixCard } from './day-mix-card';
import { DaysSummary } from './days-summary';
import { FuelTable } from './fuel-table';
import { useDayNames } from './use-day-names';

const UK_TIME = { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' } as const;

/** The home page: how clean UK electricity will be today, tomorrow and the day after (R-FE-1). */
export function MixPage() {
  const { t } = useTranslation();
  const format = useFormat();
  const mix = useEnergyMix();

  const lead = [
    t('mix.lead.source'),
    mix.data && t('mix.lead.fetchedAt', { time: format.dateTime(mix.data.generatedAt, UK_TIME) }),
    t('mix.lead.cleanFuels'),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="flex flex-col gap-7">
      <PageHeader eyebrow={t('mix.eyebrow')} title={t('mix.title')} lead={lead} />
      {mix.data ? (
        // Data that has arrived stays on screen even when a later refresh fails.
        <MixView mix={mix.data} />
      ) : !mix.isError ? (
        <MixLoading />
      ) : isConnectionError(mix.error) ? null : (
        // Without a connection the banner above the page explains and retries (D-163).
        <MixError error={mix.error} retrying={mix.isFetching} onRetry={() => void mix.refetch()} />
      )}
    </div>
  );
}

function MixView({ mix }: { mix: EnergyMixResponse }) {
  const names = useDayNames(mix.days);
  const [selected, setSelected] = useState(0);
  const cleanestIndex = mix.days.findIndex((day) => day.date === mix.cleanestDate);
  const cleanest = mix.days[cleanestIndex];
  const cleanestNames = names[cleanestIndex];

  return (
    <>
      {mix.stale && <StaleNote generatedAt={mix.generatedAt} />}
      {cleanest && hasData(cleanest) && cleanestNames && (
        <CleanestDayBanner
          day={cleanest}
          names={cleanestNames}
          onShow={() => setSelected(cleanestIndex)}
        />
      )}
      <DayMixCard
        days={mix.days}
        names={names}
        cleanestDate={mix.cleanestDate}
        selected={selected}
        onSelect={setSelected}
      />
      <div className="flex flex-wrap items-start gap-6">
        <DaysSummary days={mix.days} names={names} selected={selected} onSelect={setSelected} />
        <FuelTable days={mix.days} names={names} cleanestDate={mix.cleanestDate} />
      </div>
    </>
  );
}

function hasData(day: DayMix): day is DayMix & { cleanShare: number } {
  return day.cleanShare !== null;
}

/** The API serves its last forecast while Carbon Intensity API is down (D-16); say how old it is. */
function StaleNote({ generatedAt }: { generatedAt: string }) {
  const { t } = useTranslation();
  const format = useFormat();

  return (
    <p className="flex items-start gap-3 rounded-xl bg-warn-bg px-5 py-4 text-warn-ink">
      <History aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      {t('mix.stale', {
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

/** Not in the design: the shapes of the page in a pulsing chip colour until the data arrives. */
function MixLoading() {
  const { t } = useTranslation();

  return (
    <div role="status" className="flex flex-col gap-7">
      <span className="sr-only">{t('mix.loading')}</span>
      <div aria-hidden="true" className="h-20 animate-pulse rounded-xl bg-chip" />
      <div aria-hidden="true" className="h-[480px] animate-pulse rounded-2xl bg-chip" />
    </div>
  );
}

/** Not in the design: a card in the page's style with the reason and a new try. */
function MixError({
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
          {upstream ? t('mix.error.upstreamTitle') : t('mix.error.title')}
        </h2>
        <p className="text-muted-foreground">
          {upstream ? t('mix.error.upstream') : t('mix.error.generic')}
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
        {retrying ? t('mix.error.retrying') : t('mix.error.retry')}
      </Button>
    </div>
  );
}
