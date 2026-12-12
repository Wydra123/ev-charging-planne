import { BookingSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiFetch } from '@/lib/api/client';

import { weekRange } from './week-calendar';

/** Every week of a charger's busy intervals, e.g. to refresh them after a new reservation. */
export function bookingsQueryKey(chargerId: string) {
  return ['chargers', chargerId, 'bookings'] as const;
}

/** `GET /api/chargers/:id/bookings` answers with a bare array (D-138). */
const BookingListSchema = z.array(BookingSchema);

/**
 * The busy intervals of a charger in the week of `monday`, with the visitor's own marked `mine`
 * (D-25, D-144). Nothing is asked until a charger is picked.
 */
export function useBookings(chargerId: string | undefined, monday: string) {
  const { start, end } = weekRange(monday);
  return useQuery({
    queryKey: [...bookingsQueryKey(chargerId ?? ''), start],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ from: start, to: end });
      // Runs only with a charger (`enabled`).
      return apiFetch(`/api/chargers/${chargerId ?? ''}/bookings?${params.toString()}`, {
        schema: BookingListSchema,
        signal,
      });
    },
    enabled: chargerId !== undefined,
  });
}
