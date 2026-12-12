import type { Reservation } from '@ev/shared';
import { useTranslation } from 'react-i18next';

import { UK_TIME_ZONE } from '@/features/energy/uk-zone';
import { useFormat } from '@/i18n/format';
import { ApiError, isConnectionError } from '@/lib/api/errors';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { FormAlert } from '@/shared/ui/form-alert';

import { termIn } from './term-in';

type CancelProblem = 'started' | 'gone' | 'connection' | 'generic';

/** Why `DELETE /api/reservations/:id` failed, by its code (D-31, D-137). */
function cancelProblem(error: unknown): CancelProblem {
  if (isConnectionError(error)) {
    return 'connection';
  }
  if (error instanceof ApiError && error.code === 'RESERVATION_STARTED') {
    return 'started';
  }
  if (error instanceof ApiError && error.code === 'NOT_FOUND') {
    return 'gone';
  }
  return 'generic';
}

/**
 * The design's „Anulować rezerwację?”: names the reservation, says it cannot be undone and waits
 * for the API before it closes. While the request runs, it cannot be closed, so a failure is
 * always read out here.
 */
export function CancelReservationDialog({
  reservation,
  pending,
  error,
  onConfirm,
  onClose,
  focusAfter,
}: {
  /** The reservation to cancel; none keeps the dialog closed. */
  reservation: Reservation | null;
  pending: boolean;
  error: Error | null;
  onConfirm: (reservation: Reservation) => void;
  onClose: () => void;
  /** Where the focus goes once the reservation's row (and its button) has left the list. */
  focusAfter: () => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();

  return (
    <AlertDialog
      open={reservation !== null}
      onOpenChange={(open) => {
        if (!open && !pending) {
          onClose();
        }
      }}
    >
      {reservation && (
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            focusAfter();
          }}
        >
          <AlertDialogTitle>{t('reservations.cancel.title')}</AlertDialogTitle>
          <p>
            <strong className="block">
              {t('reservations.cancel.term', {
                ...termIn(format, reservation.start, reservation.end, UK_TIME_ZONE),
                day: format.dateTime(reservation.start, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'long',
                  timeZone: UK_TIME_ZONE,
                }),
              })}
            </strong>
            {t('reservations.cancel.charger', reservation.charger)}
          </p>
          <AlertDialogDescription>{t('reservations.cancel.text')}</AlertDialogDescription>
          {error && (
            <FormAlert>{t(`reservations.cancel.problem.${cancelProblem(error)}`)}</FormAlert>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="outline" size="sm" disabled={pending}>
                {t('reservations.cancel.back')}
              </Button>
            </AlertDialogCancel>
            {/* aria-disabled, not disabled: the focus stays on the button while the API answers. */}
            <Button
              size="sm"
              aria-disabled={pending}
              onClick={pending ? undefined : () => onConfirm(reservation)}
              className="bg-danger text-white hover:bg-danger/85 aria-disabled:cursor-default aria-disabled:opacity-60"
            >
              {pending ? t('reservations.cancel.confirming') : t('reservations.cancel.confirm')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}
