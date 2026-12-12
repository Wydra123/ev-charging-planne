import type { Charger } from '@ev/shared';
import { useTranslation } from 'react-i18next';

import { differsFromUk, UK_TIME_ZONE, visitorTimeZone, zoneName } from '@/features/energy/uk-zone';
import { useFormat } from '@/i18n/format';

import { endOf, type StartSlot, ukDate } from './start-slots';
import { termIn } from './term-in';

/**
 * The line above „Zarezerwuj”: what is still to pick, then the whole term in UK time. When the
 * visitor's clock shows other hours, their own time follows (D-32).
 */
export function ReservationSummary({
  charger,
  date,
  hours,
  slot,
}: {
  charger: Charger | undefined;
  date: string;
  hours: number | undefined;
  slot: StartSlot | undefined;
}) {
  const { t } = useTranslation();
  const format = useFormat();

  if (!charger || !date || !hours || !slot) {
    const missing = [
      !charger && t('reservation.summary.items.charger'),
      !date && t('reservation.summary.items.date'),
      !hours && t('reservation.summary.items.hours'),
      !slot && t('reservation.summary.items.start'),
    ].filter(Boolean);
    return (
      <p aria-live="polite" className="rounded-xl bg-chip px-3.5 py-3 text-muted-foreground">
        <strong>{t('reservation.summary.missing', { items: missing.join(', ') })}</strong>
      </p>
    );
  }

  const end = endOf(slot.start, hours);
  const uk = termIn(format, slot.start, end, UK_TIME_ZONE);
  const timeZone = visitorTimeZone();
  const visitor = termIn(format, slot.start, end, timeZone);

  return (
    <div aria-live="polite" className="rounded-xl bg-chip px-3.5 py-3 tabular-nums">
      <p className="font-bold">
        {t('reservation.summary.ready', {
          day: uk.day,
          from: slot.label,
          to: uk.to,
          nextDay: ukDate(end) === date ? '' : t('reservation.summary.nextDay'),
          hours,
          charger: t('reservation.summary.charger', {
            code: charger.code,
            city: charger.city,
            name: charger.name,
          }),
        })}
      </p>
      {differsFromUk([slot.start, end], timeZone) && (
        <p className="mt-1 text-sm text-muted-foreground">
          {t('reservation.summary.yourTime', {
            zone: zoneName(slot.start, timeZone),
            ...visitor,
          })}
        </p>
      )}
    </div>
  );
}
