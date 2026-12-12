import type { DayMix, EnergyMixResponse } from '@ev/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { isConnectionError } from '@/lib/api/errors';
import { PageHeader } from '@/shared/ui/page-header';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

import { ForecastError, StaleNote } from '../forecast-states';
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
  useDocumentTitle(t('nav.mix'));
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
        <ForecastError
          error={mix.error}
          retrying={mix.isFetching}
          onRetry={() => void mix.refetch()}
        />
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
