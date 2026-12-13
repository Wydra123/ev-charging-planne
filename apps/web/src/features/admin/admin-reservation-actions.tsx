import { type AdminReservation, reservationNumber } from '@ev/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { fullName } from './admin-reservations';
import { actionRefusal, useAdminCancel, useMarkAttended } from './use-admin-reservation-actions';

const ACTION =
  'min-h-9.5 rounded-[10px] border bg-transparent px-3 text-[13px] font-semibold aria-disabled:opacity-60';

/**
 * Column „Akcje” (design `AdminRezerwacje`): „Był(a) na miejscu” corrects a no-show, „Anuluj”
 * cancels a reservation that has not started; each says how it went in a toast.
 */
export function AdminReservationActions({
  reservation,
  canMarkAttended,
  canCancel,
}: {
  reservation: AdminReservation;
  canMarkAttended: boolean;
  canCancel: boolean;
}) {
  const { t } = useTranslation();
  const markAttended = useMarkAttended();
  const cancel = useAdminCancel();
  const code = reservationNumber(reservation.id);
  const busy = markAttended.isPending || cancel.isPending;
  const refused = (error: unknown) =>
    toast.error(t(`admin.reservations.refusal.${actionRefusal(error)}`, { code }));

  return (
    <span className="inline-flex gap-1.5">
      {canMarkAttended && (
        <button
          type="button"
          aria-label={t('admin.reservations.attendedFor', { code })}
          aria-disabled={busy}
          onClick={
            busy
              ? undefined
              : () =>
                  markAttended.mutate(reservation, {
                    onSuccess: () => toast.success(t('admin.reservations.attendedDone', { code })),
                    onError: refused,
                  })
          }
          className={`${ACTION} border-[#B9E3D6] text-clean`}
        >
          {t('admin.reservations.attended')}
        </button>
      )}
      {canCancel && (
        <button
          type="button"
          aria-label={t('admin.reservations.cancelFor', { code })}
          aria-disabled={busy}
          onClick={
            busy
              ? undefined
              : () =>
                  cancel.mutate(reservation, {
                    onSuccess: ({ emailed }) =>
                      toast.success(
                        t(
                          emailed
                            ? 'admin.reservations.cancelDone'
                            : 'admin.reservations.cancelDoneNoEmail',
                          { code, name: fullName(reservation.user) },
                        ),
                      ),
                    onError: refused,
                  })
          }
          className={`${ACTION} border-[#F2B8B1] text-err-ink`}
        >
          {t('admin.reservations.cancel')}
        </button>
      )}
    </span>
  );
}
