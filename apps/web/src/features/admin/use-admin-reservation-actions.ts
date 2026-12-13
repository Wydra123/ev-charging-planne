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

function settle(queryClient: QueryClient, updated: AdminReservation) {
  queryClient.setQueryData<AdminReservation[]>(ADMIN_RESERVATIONS_QUERY_KEY, (list) =>
    list?.map((reservation) => (reservation.id === updated.id ? updated : reservation)),
  );
  void queryClient.invalidateQueries({
    predicate: ({ queryKey }) => queryKey[0] === 'admin' && queryKey[1] !== 'reservations',
  });
}

function refreshOnRefusal(queryClient: QueryClient, error: Error) {
  if (error instanceof ApiError) {
    void queryClient.invalidateQueries({ queryKey: ADMIN_RESERVATIONS_QUERY_KEY });
  }
}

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

export const ACTION_REFUSALS = [
  'SLOT_TAKEN',
  'NOT_A_NO_SHOW',
  'RESERVATION_CANCELLED',
  'RESERVATION_STARTED',
  'NOT_FOUND',
] as const satisfies readonly ErrorCode[];
export type ActionRefusal = (typeof ACTION_REFUSALS)[number] | 'other';

export function actionRefusal(error: unknown): ActionRefusal {
  const code = error instanceof ApiError ? error.code : undefined;
  return ACTION_REFUSALS.find((refusal) => refusal === code) ?? 'other';
}
