import type { Me } from '@ev/shared';
import { Bell } from 'lucide-react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { UK_TIME_ZONE } from '@/features/energy/uk-zone';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

import { isUkToday, reminderTime } from './reminders';

/**
 * The design's „Przypomnij mi e-mailem” (D-193): checked at first, and saying when the reminder
 * would go out for the picked start, or why it will not.
 */
export function ReminderChoice({
  field,
  checked,
  me,
  start,
  now,
}: {
  field: UseFormRegisterReturn<'remind'>;
  checked: boolean;
  me: Me;
  /** The picked start, once there is one. */
  start: string | undefined;
  now: number;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const lead = me.remindLeadMin;

  let text: string;
  if (!checked) {
    text = t('reservation.remind.off');
  } else if (lead === null) {
    text = t('reservation.remind.accountOff');
  } else {
    const leadLabel = t(`account.notifications.leads.${lead}`);
    const at = start === undefined ? undefined : reminderTime(start, lead, now);
    if (start === undefined) {
      text = t('reservation.remind.noTerm', { lead: leadLabel, email: me.email });
    } else if (!at) {
      text = t('reservation.remind.tooLate', { lead: leadLabel });
    } else {
      const time = format.dateTime(at, {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: UK_TIME_ZONE,
      });
      const when = isUkToday(at, now)
        ? t('reservations.reminder.today', { time })
        : t('reservations.reminder.day', {
            day: format.dateTime(at, {
              weekday: 'short',
              day: '2-digit',
              month: '2-digit',
              timeZone: UK_TIME_ZONE,
            }),
            time,
          });
      text = t('reservation.remind.at', { lead: leadLabel, when, email: me.email });
    }
  }

  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors',
        checked ? 'border-brand' : 'border-line',
      )}
    >
      <input type="checkbox" {...field} className="mt-0.5 size-5 shrink-0 accent-brand" />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 font-semibold">
          <Bell aria-hidden className="size-4.5" />
          {t('reservation.remind.label')}
        </span>
        <span className="mt-0.5 block text-[13px] break-words text-muted-foreground">{text}</span>
      </span>
    </label>
  );
}
