import type { ActivitySource } from '@ev/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';
import { Button } from '@/shared/ui/button';

import { activityActor, activityEvent, activityResult } from './activity-text';
import { ACTIVITY_FILTERS, type ActivityFilter, useActivity } from './use-activity';

/** The design's badge colours per source, the same in every theme like the fuels' colours. */
const SOURCE_BADGE: Record<ActivitySource, string> = {
  API: 'bg-[#E8EEFC] text-[#1F44B8]',
  DB: 'bg-[#EFE9FF] text-[#5B3FD6]',
  AUTH: 'bg-[#FFF3DC] text-[#8A5A00]',
  MAIL: 'bg-[#E3F4EE] text-[#0B5C4C]',
  CRON: 'bg-[#EEEDE7] text-[#3A3D44]',
  ADMIN: 'bg-[#FDECEA] text-[#8F1D14]',
};

const RESULT_INK = {
  ok: 'text-clean',
  warn: 'text-warn-ink',
  error: 'text-err-ink',
  failed: 'text-err-ink',
} as const;

const chip = (pressed: boolean) =>
  cn(
    'min-h-8.5 rounded-full border px-3 text-[13px] font-semibold',
    pressed ? 'border-sel-bg bg-sel-bg text-sel-ink' : 'border-line hover:border-ink',
  );

/**
 * „Dziennik aktywności — API i baza danych” (design `Admin`): the latest events and API requests,
 * filtered by source and refreshed every few seconds until paused (D-205).
 */
export function ActivityLog() {
  const { t } = useTranslation();
  const format = useFormat();
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [live, setLive] = useState(true);
  const activity = useActivity(filter, live);
  const time = (at: string) =>
    format.dateTime(at, { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return (
    <section
      aria-labelledby="admin-log"
      className="overflow-hidden rounded-2xl border border-line bg-surface"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-4">
        <h2 id="admin-log" className="font-display text-[19px] font-semibold">
          {t('admin.log.title')}
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          <div role="group" aria-label={t('admin.log.filter')} className="contents">
            {ACTIVITY_FILTERS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={filter === option}
                onClick={() => setFilter(option)}
                className={chip(filter === option)}
              >
                {t(`admin.log.filters.${option}`)}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setLive(!live)}
            className="inline-flex min-h-8.5 items-center gap-1.5 rounded-full border border-line px-3 text-[13px] font-semibold hover:border-ink"
          >
            <span aria-hidden="true">{live ? '❚❚' : '▶'}</span>
            {live ? t('admin.log.pause') : t('admin.log.resume')}
          </button>
        </div>
      </div>
      {activity.isError && !activity.data ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 px-5 pb-5 text-err-ink">
          {t('admin.log.error')}
          <Button variant="outline" size="sm" onClick={() => void activity.refetch()}>
            {t('admin.retry')}
          </Button>
        </div>
      ) : activity.data?.length === 0 ? (
        <p className="px-5 pb-5 text-muted-foreground">{t('admin.log.empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-bg/60 text-left text-xs tracking-[0.04em] text-muted-foreground uppercase">
                <th scope="col" className="w-24 border-b border-line px-3 py-2.5 font-semibold">
                  {t('admin.log.columns.time')}
                </th>
                <th scope="col" className="w-21 border-b border-line px-3 py-2.5 font-semibold">
                  {t('admin.log.columns.source')}
                </th>
                <th scope="col" className="border-b border-line px-3 py-2.5 font-semibold">
                  {t('admin.log.columns.event')}
                </th>
                <th scope="col" className="w-30 border-b border-line px-3 py-2.5 font-semibold">
                  {t('admin.log.columns.result')}
                </th>
                <th scope="col" className="w-30 border-b border-line px-3 py-2.5 font-semibold">
                  {t('admin.log.columns.who')}
                </th>
              </tr>
            </thead>
            <tbody>
              {activity.data?.map((entry, index) => {
                const event = activityEvent(entry);
                const result = activityResult(entry);
                const actor = activityActor(entry);
                return (
                  <tr
                    // Entries have no id: time, action and place in the list tell them apart.
                    key={`${entry.at}-${entry.action}-${index}`}
                    className="border-b border-line last:border-b-0"
                  >
                    <td className="px-3 py-3 font-mono text-[13px] whitespace-nowrap text-muted-foreground">
                      {time(entry.at)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          'inline-block rounded-md px-2 py-0.5 font-mono text-xs font-semibold',
                          SOURCE_BADGE[entry.source],
                        )}
                      >
                        {entry.source}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-[13px] [overflow-wrap:anywhere]">
                      {'raw' in event ? event.raw : t(`admin.log.event.${event.key}`, event.values)}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={cn(
                          'font-mono text-[13px] font-semibold',
                          result.kind === 'request'
                            ? RESULT_INK[result.tone]
                            : result.kind === 'failed' && RESULT_INK.failed,
                        )}
                      >
                        {result.kind === 'request'
                          ? t('admin.log.result.request', {
                              status: result.status,
                              ms: format.number(result.ms),
                            })
                          : t(`admin.log.result.${result.kind}`)}
                      </span>
                    </td>
                    <td
                      title={entry.actor ?? undefined}
                      className="px-3 py-3 text-[13px] whitespace-nowrap text-muted-foreground"
                    >
                      {actor ??
                        (entry.source === 'API' ? t('admin.log.guest') : t('admin.log.system'))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
