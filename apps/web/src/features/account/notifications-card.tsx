import { DEFAULT_REMIND_LEAD_MIN, type Me, REMIND_LEADS_MIN, type RemindLead } from '@ev/shared';
import { Bell, BellOff } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import { FormAlert } from '@/shared/ui/form-alert';

import { useUpdateNotifications } from './use-update-me';

/**
 * The design's „Powiadomienia”: reminder e-mails on or off and how long before the start (D-193),
 * each saved as soon as it is picked.
 */
export function NotificationsCard({ me }: { me: Me }) {
  const { t } = useTranslation();
  const update = useUpdateNotifications();
  const id = useId();
  const lead = me.remindLeadMin;
  const on = lead !== null;
  // Turned off and on again, reminders come back with the lead picked before on this page.
  const [lastLead, setLastLead] = useState<RemindLead>(lead ?? DEFAULT_REMIND_LEAD_MIN);

  const pick = (next: RemindLead) => {
    setLastLead(next);
    update.mutate({ remindLeadMin: next });
  };

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-4 rounded-[20px] border border-line bg-surface p-7 max-[420px]:p-5"
    >
      <div>
        <h2 id={`${id}-title`} className="text-[22px] font-semibold">
          {t('account.notifications.title')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('account.notifications.description')}</p>
      </div>
      {update.isError && <FormAlert>{t('account.notifications.error')}</FormAlert>}

      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => update.mutate({ remindLeadMin: on ? null : lastLead })}
        className={cn(
          'flex min-h-16 w-full items-center gap-3.5 rounded-[14px] border bg-transparent px-3.5 py-2.5 text-left transition-colors',
          on ? 'border-brand' : 'border-line',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors',
            on ? 'bg-brand text-white' : 'bg-chip text-muted-foreground',
          )}
        >
          {on ? <Bell className="size-5" /> : <BellOff className="size-5" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{t('account.notifications.switch')}</span>
          <span className="block text-[13px] break-words text-muted-foreground">
            {on
              ? t('account.notifications.on', { lead: t(`account.notifications.leads.${lead}`) })
              : t('account.notifications.off')}
          </span>
        </span>
        <span
          aria-hidden
          className={cn(
            'relative h-7 w-12 shrink-0 rounded-full transition-colors',
            on ? 'bg-brand' : 'bg-field',
          )}
        >
          <span
            className={cn(
              'absolute top-0.75 size-5.5 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.3)] transition-[left]',
              on ? 'left-5.75' : 'left-0.75',
            )}
          />
        </span>
      </button>

      {on && (
        <>
          <fieldset>
            <legend className="mb-2 font-semibold">{t('account.notifications.when')}</legend>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(72px,1fr))] gap-1.5">
              {REMIND_LEADS_MIN.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={option === lead}
                  onClick={() => pick(option)}
                  className="min-h-11 min-w-0 rounded-[10px] border border-line px-1.5 text-sm font-semibold transition-colors aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg"
                >
                  {t(`account.notifications.leads.${option}`)}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="text-[13px] text-muted-foreground">{t('account.notifications.hint')}</p>
        </>
      )}
    </section>
  );
}
