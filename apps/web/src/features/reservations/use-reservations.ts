import { type Reservation, ReservationSchema } from '@ev/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { apiFetch } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

import { bestFreeWindowsQueryKey } from './use-best-free-window';
import { bookingsQueryKey } from './use-bookings';

export const RESERVATIONS_QUERY_KEY = ['reservations'] as const;

const ReservationListSchema = z.array(ReservationSchema);

export function useReservations() {
  return useQuery({
    queryKey: RESERVATIONS_QUERY_KEY,
    queryFn: ({ signal }) =>
      apiFetch('/api/reservations', { schema: ReservationListSchema, signal }),
  });
}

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
      if (error instanceof ApiError) {
        void refresh(reservation);
      }
    },
  });
}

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
      if (error instanceof ApiError) {
        void queryClient.invalidateQueries({ queryKey: RESERVATIONS_QUERY_KEY });
      }
    },
  });
}
