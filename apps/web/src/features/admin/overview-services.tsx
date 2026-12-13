import type { AdminOverview } from '@ev/shared';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import { adminTime } from './admin-time';
import { carbonState, jobState, mailState, type ServiceState } from './service-states';

const DOT: Record<ServiceState, string> = {
  ok: 'bg-[#2F9C85]',
  warn: 'bg-[#E0A82E]',
  error: 'bg-[#C93428]',
  unknown: 'bg-field',
};
const INK: Record<ServiceState, string> = {
  ok: 'text-clean',
  warn: 'text-warn-ink',
  error: 'text-err-ink',
  unknown: 'text-muted-foreground',
};

interface Service {
  name: string;
  state: ServiceState;
  detail: string;
}

/**
 * The overview's services (design `Admin`): the API, the database, the Carbon Intensity API, the two
 * jobs and the mail. The design's server (VPS) is left out: the API runs on Render (D-205).
 */
export function OverviewServices({ overview }: { overview: AdminOverview }) {
  const { t } = useTranslation();
  const format = useFormat();
  const now = overview.generatedAt;
  const at = (instant: string) => adminTime(format, instant, now);
  const { database, carbonIntensity, jobs, mail } = overview;

  const services: Service[] = [
    {
      name: t('admin.overview.services.api'),
      state: 'ok',
      detail: t('admin.overview.services.apiDetail', {
        version: overview.api.version,
        at: at(overview.api.startedAt),
      }),
    },
    {
      name: t('admin.overview.services.database'),
      state: database.ok ? 'ok' : 'error',
      detail: database.ok
        ? t('admin.overview.services.databaseDetail', {
            ms: database.pingMs ?? '—',
            migrations: database.migrations ?? '—',
          })
        : t('admin.overview.services.databaseDown'),
    },
    {
      name: t('admin.overview.services.carbon'),
      state: carbonState(carbonIntensity),
      detail:
        carbonState(carbonIntensity) === 'error' && carbonIntensity.failedAt
          ? t('admin.overview.services.carbonFailed', { at: at(carbonIntensity.failedAt) })
          : carbonIntensity.fetchedAt
            ? t('admin.overview.services.carbonOk', { at: at(carbonIntensity.fetchedAt) })
            : t('admin.overview.services.carbonNone'),
    },
    {
      name: t('admin.overview.services.reminders'),
      state: jobState(jobs.reminders, now),
      detail: jobs.reminders
        ? t('admin.overview.services.remindersDetail', {
            at: at(jobs.reminders.at),
            sent: jobs.reminders.details.sent ?? 0,
            failed: jobs.reminders.details.failed ?? 0,
          })
        : t('admin.overview.services.jobNever'),
    },
    {
      name: t('admin.overview.services.noShows'),
      state: jobState(jobs.noShows, now),
      detail: jobs.noShows
        ? t('admin.overview.services.noShowsDetail', {
            at: at(jobs.noShows.at),
            marked: jobs.noShows.details.marked ?? 0,
            blocked: jobs.noShows.details.blocked ?? 0,
          })
        : t('admin.overview.services.jobNever'),
    },
    {
      name: t('admin.overview.services.mail'),
      state: mailState(mail),
      detail: mail.delivers
        ? t('admin.overview.services.mailDetail', { sent: mail.sentToday, limit: mail.dailyLimit })
        : t('admin.overview.services.mailLogOnly'),
    },
  ];

  return (
    <section
      aria-labelledby="admin-services"
      className="flex min-w-0 flex-[1_1_300px] flex-col gap-1 rounded-2xl border border-line bg-surface px-5 py-4.5"
    >
      <h2 id="admin-services" className="mb-1.5 font-display text-[19px] font-semibold">
        {t('admin.overview.services.title')}
      </h2>
      <ul>
        {services.map((service) => (
          <li key={service.name} className="flex items-start gap-2.5 border-t border-chip py-2.25">
            <span
              aria-hidden="true"
              className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', DOT[service.state])}
            />
            <span className="min-w-0 flex-auto">
              <span className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="text-sm font-semibold">{service.name}</span>
                <span className={cn('text-xs font-bold', INK[service.state])}>
                  {t(`admin.overview.services.state.${service.state}`)}
                </span>
              </span>
              <span className="block text-[13px] text-muted-foreground">{service.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
