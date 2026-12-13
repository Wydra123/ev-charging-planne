import { type CheckInRequest, type LatLng, type Reservation, ReservationSchema } from '@ev/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

import { RESERVATIONS_QUERY_KEY } from './use-reservations';

export function useCheckIn(reservationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CheckInRequest) =>
      apiFetch(`/api/reservations/${reservationId}/check-in`, {
        method: 'POST',
        body,
        schema: ReservationSchema,
      }),
    onSuccess: (updated) =>
      queryClient.setQueryData<Reservation[]>(RESERVATIONS_QUERY_KEY, (list) =>
        list?.map((reservation) => (reservation.id === updated.id ? updated : reservation)),
      ),
    onError: (error) => {
      if (error instanceof ApiError && (error.status === 409 || error.status === 404)) {
        void queryClient.invalidateQueries({ queryKey: RESERVATIONS_QUERY_KEY });
      }
    },
  });
}

export class LocationError extends Error {
  override readonly name = 'LocationError';

  constructor(readonly reason: 'denied' | 'unavailable') {
    super(`Location ${reason}`);
  }
}

const PERMISSION_DENIED = 1;

const OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15_000,
  maximumAge: 0,
};

export function currentPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new LocationError('unavailable'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      (error) =>
        reject(new LocationError(error.code === PERMISSION_DENIED ? 'denied' : 'unavailable')),
      OPTIONS,
    );
  });
}
