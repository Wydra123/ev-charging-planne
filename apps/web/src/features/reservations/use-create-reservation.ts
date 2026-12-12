import { type CreateReservationRequest, type Reservation, ReservationSchema } from '@ev/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

import { bestFreeWindowsQueryKey } from './use-best-free-window';
import { bookingsQueryKey } from './use-bookings';
import { CHARGERS_QUERY_KEY } from './use-chargers';
import { RESERVATIONS_QUERY_KEY } from './use-reservations';

/** `POST /api/reservations`; the account comes from the session cookie (D-144). */
export function useCreateReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateReservationRequest) =>
      apiFetch('/api/reservations', { method: 'POST', body, schema: ReservationSchema }),
    onSuccess: (reservation) => {
      // The confirmation screen finds the new reservation in the list at once (D-196); the list is
      // fetched again all the same.
      queryClient.setQueryData<Reservation[]>(
        RESERVATIONS_QUERY_KEY,
        (list) => list && [...list.filter((item) => item.id !== reservation.id), reservation],
      );
      // The calendar shows the new reservation as the visitor's own, the cleanest free window moves
      // past it and „Moje rezerwacje” lists it; the confirmation does not wait for any of them.
      void queryClient.invalidateQueries({ queryKey: bookingsQueryKey(reservation.charger.id) });
      void queryClient.invalidateQueries({
        queryKey: bestFreeWindowsQueryKey(reservation.charger.id),
      });
      void queryClient.invalidateQueries({ queryKey: RESERVATIONS_QUERY_KEY });
    },
    onError: (error) => {
      // The only 404 here is an unknown charger: the list on screen is out of date.
      if (error instanceof ApiError && error.code === 'NOT_FOUND') {
        void queryClient.invalidateQueries({ queryKey: CHARGERS_QUERY_KEY });
      }
    },
  });
}
