import { CircleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { UK_TIME_ZONE } from '@/features/energy/uk-zone';
import { useFormat } from '@/i18n/format';

import type { ReservationProblem } from './reservation-problem';
import { termIn } from './term-in';

/** Why the reservation was not made, read out as soon as it appears (R-FE-6). */
export function ReservationAlert({
  problem,
  chargerCode,
}: {
  problem: ReservationProblem;
  /** The charger that was asked for; the taken slot's message names it. */
  chargerCode: string | undefined;
}) {
  const { t } = useTranslation();
  const format = useFormat();

  const conflict = problem.kind === 'slotTaken' ? problem.conflict : null;
  const blockedUntil = problem.kind === 'blocked' ? problem.until : null;
  const text =
    conflict && chargerCode
      ? t('reservation.problem.slotTaken.conflict', {
          charger: chargerCode,
          ...termIn(format, conflict.start, conflict.end, UK_TIME_ZONE),
        })
      : problem.kind === 'blocked' && problem.byAdmin
        ? t('reservation.problem.blocked.admin')
        : blockedUntil
          ? t('reservation.problem.blocked.until', {
              day: termIn(format, blockedUntil, blockedUntil, UK_TIME_ZONE).day,
              time: termIn(format, blockedUntil, blockedUntil, UK_TIME_ZONE).from,
            })
          : t(`reservation.problem.${problem.kind}.text`);

  return (
    <div
      role="alert"
      className="flex gap-3 rounded-xl border border-err-bd bg-err-bg px-4 py-3.5 text-err-ink"
    >
      <CircleAlert aria-hidden className="mt-px size-5.5 shrink-0" />
      <div className="flex min-w-0 flex-col gap-2">
        <strong>{t(`reservation.problem.${problem.kind}.title`)}</strong>
        <span className="text-sm">{text}</span>
      </div>
    </div>
  );
}
