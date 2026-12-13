import { useTranslation } from 'react-i18next';

import { useNow } from '@/features/energy/use-now';
import { useFormat } from '@/i18n/format';

/** The heading of each view of the panel, with the live UTC clock of the design. */
export function AdminPageHeader({ title, lead }: { title: string; lead: string }) {
  const { t } = useTranslation();

  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="font-mono text-xs tracking-[0.06em] text-muted-foreground uppercase">
          {t('admin.eyebrow')}
        </p>
        <h1 className="mt-0.5 font-display text-[34px] leading-[1.1] font-semibold tracking-[-0.01em] text-balance">
          {title}
        </h1>
        <p className="mt-1 text-muted-foreground">{lead}</p>
      </div>
      <LiveClock />
    </header>
  );
}

function LiveClock() {
  const { t } = useTranslation();
  const format = useFormat();
  const now = new Date(useNow(1000));

  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] font-semibold tabular-nums">
      <span aria-hidden="true" className="relative size-2">
        <span className="absolute inset-0 rounded-full bg-[#2F9C85]" />
        <span className="absolute inset-0 animate-ring rounded-full bg-[#2F9C85] motion-reduce:animate-none" />
      </span>
      {t('admin.clock', {
        day: format.dateTime(now, {
          timeZone: 'UTC',
          weekday: 'short',
          day: 'numeric',
          month: 'numeric',
        }),
        time: format.dateTime(now, {
          timeZone: 'UTC',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      })}
    </span>
  );
}
