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
