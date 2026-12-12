import { type Reservation, ReservationSchema } from '@ev/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { apiFetch } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

import { bestFreeWindowsQueryKey } from './use-best-free-window';
import { bookingsQueryKey } from './use-bookings';

export const RESERVATIONS_QUERY_KEY = ['reservations'] as const;

/** `GET /api/reservations` answers with a bare array (D-136). */
const ReservationListSchema = z.array(ReservationSchema);

/** All reservations of the signed-in account, cancelled ones too, by start (D-136, D-144). */
export function useReservations() {
  return useQuery({
    queryKey: RESERVATIONS_QUERY_KEY,
    queryFn: ({ signal }) =>
      apiFetch('/api/reservations', { schema: ReservationListSchema, signal }),
  });
}

/**
 * `DELETE /api/reservations/:id` (D-137). Done means the list and the charger's calendar have been
 * fetched again, so the row has already moved to the past tab when the dialog closes.
 */
export function useCancelReservation() {
  const queryClient = useQueryClient();
  const refresh = (reservation: Reservation) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: RESERVATIONS_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: bookingsQueryKey(reservation.charger.id) }),
      queryClient.invalidateQueries({ queryKey: bestFreeWindowsQueryKey(reservation.charger.id) }),
    ]);

  return useMutation({
    mutationFn: (reservation: Reservation) =>
      apiFetch(`/api/reservations/${reservation.id}`, { method: 'DELETE' }),
    onSuccess: (_, reservation) => refresh(reservation),
    onError: (error, reservation) => {
      // Started in the meantime, or gone (the seed makes the demo account's reservations anew,
      // D-157): the row on screen is out of date either way.
      if (error instanceof ApiError) {
        void refresh(reservation);
      }
    },
  });
}

/**
 * `PATCH /api/reservations/:id/reminder` (D-193): the bell of a row. The answer replaces the
 * reservation in the list, so the row shows what the API decided (e.g. still off when too late).
 */
export function useSetReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ reservation, remind }: { reservation: Reservation; remind: boolean }) =>
      apiFetch(`/api/reservations/${reservation.id}/reminder`, {
        method: 'PATCH',
        body: { remind },
        schema: ReservationSchema,
      }),
    onSuccess: (updated) =>
      queryClient.setQueryData<Reservation[]>(RESERVATIONS_QUERY_KEY, (list) =>
        list?.map((reservation) => (reservation.id === updated.id ? updated : reservation)),
      ),
    onError: (error) => {
      // Started or gone in the meantime: the list on screen is out of date.
      if (error instanceof ApiError) {
        void queryClient.invalidateQueries({ queryKey: RESERVATIONS_QUERY_KEY });
      }
    },
  });
}
