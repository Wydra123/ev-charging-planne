import {
  type AdminReservation,
  AdminCancelResultSchema,
  AdminReservationSchema,
  type ErrorCode,
} from '@ev/shared';
import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

import { ADMIN_RESERVATIONS_QUERY_KEY } from './use-admin-reservations';

/**
 * Puts the API's answer in the list at once and has the rest of the panel fetched again: the
 * overview's counts, the log with the new entry, the accounts' no-shows.
 */
function settle(queryClient: QueryClient, updated: AdminReservation) {
  queryClient.setQueryData<AdminReservation[]>(ADMIN_RESERVATIONS_QUERY_KEY, (list) =>
    list?.map((reservation) => (reservation.id === updated.id ? updated : reservation)),
  );
  void queryClient.invalidateQueries({
    predicate: ({ queryKey }) => queryKey[0] === 'admin' && queryKey[1] !== 'reservations',
  });
}

/** A refusal means the row was out of date (another admin, the no-show job): fetch the list. */
function refreshOnRefusal(queryClient: QueryClient, error: Error) {
  if (error instanceof ApiError) {
    void queryClient.invalidateQueries({ queryKey: ADMIN_RESERVATIONS_QUERY_KEY });
  }
}

/** `POST /api/admin/reservations/:id/attended` (D-206): „Był(a) na miejscu” on a no-show. */
export function useMarkAttended() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reservation: AdminReservation) =>
      apiFetch(`/api/admin/reservations/${reservation.id}/attended`, {
        method: 'POST',
        schema: AdminReservationSchema,
      }),
    onSuccess: (updated) => settle(queryClient, updated),
    onError: (error) => refreshOnRefusal(queryClient, error),
  });
}

/** `POST /api/admin/reservations/:id/cancel` (D-207): cancels and e-mails the client. */
export function useAdminCancel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reservation: AdminReservation) =>
      apiFetch(`/api/admin/reservations/${reservation.id}/cancel`, {
        method: 'POST',
        schema: AdminCancelResultSchema,
      }),
    onSuccess: ({ reservation }) => settle(queryClient, reservation),
    onError: (error) => refreshOnRefusal(queryClient, error),
  });
}

/** Refusals the panel explains; anything else gets the general „try again”. */
export const ACTION_REFUSALS = [
  'SLOT_TAKEN',
  'NOT_A_NO_SHOW',
  'RESERVATION_CANCELLED',
  'RESERVATION_STARTED',
  'NOT_FOUND',
] as const satisfies readonly ErrorCode[];
export type ActionRefusal = (typeof ACTION_REFUSALS)[number] | 'other';

/** Which explanation an action's error gets. */
export function actionRefusal(error: unknown): ActionRefusal {
  const code = error instanceof ApiError ? error.code : undefined;
  return ACTION_REFUSALS.find((refusal) => refusal === code) ?? 'other';
}
