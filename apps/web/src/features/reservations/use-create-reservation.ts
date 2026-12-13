import { type CreateReservationRequest, type Reservation, ReservationSchema } from '@ev/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

import { bestFreeWindowsQueryKey } from './use-best-free-window';
import { bookingsQueryKey } from './use-bookings';
import { CHARGERS_QUERY_KEY } from './use-chargers';
import { RESERVATIONS_QUERY_KEY } from './use-reservations';

export function useCreateReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateReservationRequest) =>
      apiFetch('/api/reservations', { method: 'POST', body, schema: ReservationSchema }),
    onSuccess: (reservation) => {
      queryClient.setQueryData<Reservation[]>(
        RESERVATIONS_QUERY_KEY,
        (list) => list && [...list.filter((item) => item.id !== reservation.id), reservation],
      );
      void queryClient.invalidateQueries({ queryKey: bookingsQueryKey(reservation.charger.id) });
      void queryClient.invalidateQueries({
        queryKey: bestFreeWindowsQueryKey(reservation.charger.id),
      });
      void queryClient.invalidateQueries({ queryKey: RESERVATIONS_QUERY_KEY });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'NOT_FOUND') {
        void queryClient.invalidateQueries({ queryKey: CHARGERS_QUERY_KEY });
      }
    },
  });
}
