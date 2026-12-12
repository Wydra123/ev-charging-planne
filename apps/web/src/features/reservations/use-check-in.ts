import { type CheckInRequest, type LatLng, type Reservation, ReservationSchema } from '@ev/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

import { RESERVATIONS_QUERY_KEY } from './use-reservations';

/**
 * `POST /api/reservations/:id/check-in` (D-197). The answer replaces the reservation in the list,
 * so the screen and „Moje rezerwacje” show it confirmed at once.
 */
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
      // Closed, cancelled or gone in the meantime: the reservation on screen is out of date.
      if (error instanceof ApiError && (error.status === 409 || error.status === 404)) {
        void queryClient.invalidateQueries({ queryKey: RESERVATIONS_QUERY_KEY });
      }
    },
  });
}

/** Why the location could not be had: refused by the visitor, or not found (no GPS, timeout). */
export class LocationError extends Error {
  override readonly name = 'LocationError';

  constructor(readonly reason: 'denied' | 'unavailable') {
    super(`Location ${reason}`);
  }
}

/** `GeolocationPositionError.PERMISSION_DENIED`; the constant is missing outside browsers. */
const PERMISSION_DENIED = 1;

const OPTIONS: PositionOptions = {
  // 150 m (D-149) needs a real fix: a cached or a coarse one may be off by more than that.
  enableHighAccuracy: true,
  timeout: 15_000,
  maximumAge: 0,
};

/**
 * The visitor's position, asked for once when they press „Jestem na miejscu”. It goes only to the
 * check-in, which compares it with the charger and does not keep it (D-197).
 *
 * @throws LocationError when the browser refuses or cannot find the position.
 */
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
