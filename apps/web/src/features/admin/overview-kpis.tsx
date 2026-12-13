import type { AdminOverview } from '@ev/shared';
import { useTranslation } from 'react-i18next';

import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import { okShare } from './service-states';

interface Kpi {
  label: string;
  value: string;
  sub: string;
  subClass: string;
  /** The bar under the figure, 0–100, with its colour; none for a figure without a scale. */
  bar?: { value: number; className: string };
}

/** The overview's four figures (design `Admin`): requests, database, reservations, e-mails. */
export function OverviewKpis({ overview }: { overview: AdminOverview }) {
  const { t } = useTranslation();
  const format = useFormat();
  const { traffic, database, reservationsToday, mail } = overview;
  const share = okShare(traffic);

  const kpis: Kpi[] = [
    {
      label: t('admin.overview.kpi.requests'),
      value: format.number(traffic.requests),
      sub:
        share === null
          ? t('admin.overview.kpi.requestsNone')
          : t('admin.overview.kpi.requestsSub', {
              share: format.percent(share),
              ms: format.number(traffic.averageMs ?? 0),
            }),
      subClass: share === null ? 'text-muted-foreground' : 'text-clean',
      bar: share === null ? undefined : { value: share, className: 'bg-[#2F9C85]' },
    },
    {
      label: t('admin.overview.kpi.database'),
      value: database.pingMs === null ? '—' : t('admin.ms', { ms: format.number(database.pingMs) }),
      sub: database.ok
        ? t('admin.overview.kpi.databaseSub', {
            connections: database.connections ?? '—',
            size:
              database.sizeBytes === null
                ? '—'
                : t('admin.megabytes', {
                    size: format.number(database.sizeBytes / 1_000_000, {
                      maximumFractionDigits: 0,
                    }),
                  }),
          })
        : t('admin.overview.kpi.databaseDown'),
      subClass: database.ok ? 'text-muted-foreground' : 'text-err-ink',
    },
    {
      label: t('admin.overview.kpi.reservations'),
      value: format.number(reservationsToday.total),
      sub: t('admin.overview.kpi.reservationsSub', {
        ongoing: reservationsToday.ongoing,
        noShows: reservationsToday.noShows,
      }),
      subClass: 'text-muted-foreground',
    },
    {
      label: t('admin.overview.kpi.mail'),
      value: `${format.number(mail.sentToday)} / ${format.number(mail.dailyLimit)}`,
      sub: !mail.delivers
        ? t('admin.overview.kpi.mailLogOnly')
        : mail.failedToday > 0
          ? t('admin.overview.kpi.mailFailed', { count: mail.failedToday })
          : t('admin.overview.kpi.mailSub'),
      subClass: 'text-warn-ink',
      bar: {
        value: Math.min(100, (mail.sentToday / mail.dailyLimit) * 100),
        className: 'bg-[#E0A82E]',
      },
    },
  ];

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3.5">
      {kpis.map((kpi) => (
        <div
          key={kpi.label}
          className="flex flex-col gap-1 rounded-2xl border border-line bg-surface px-4.5 py-4"
        >
          <span className="text-[13px] font-semibold text-muted-foreground">{kpi.label}</span>
          <span className="font-display text-[30px] leading-[1.1] font-semibold tabular-nums">
            {kpi.value}
          </span>
          <span className={cn('text-[13px]', kpi.subClass)}>{kpi.sub}</span>
          {kpi.bar && (
            <span aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-chip">
              <span
                className={cn('block h-full rounded-full', kpi.bar.className)}
                style={{ width: `${kpi.bar.value}%` }}
              />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
