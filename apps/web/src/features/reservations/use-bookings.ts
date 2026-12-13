import { BookingSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiFetch } from '@/lib/api/client';

import { type Interval, weekRange } from './week-calendar';

/** Every week of a charger's busy intervals, e.g. to refresh them after a new reservation. */
export function bookingsQueryKey(chargerId: string) {
  return ['chargers', chargerId, 'bookings'] as const;
}

/** `GET /api/chargers/:id/bookings` answers with a bare array (D-138). */
const BookingListSchema = z.array(BookingSchema);

/**
 * The busy intervals of a charger in `range`, with the visitor's own marked `mine` (D-25, D-144).
 * Nothing is asked until a charger is picked.
 */
export function useBookingsIn(chargerId: string | undefined, { start, end }: Interval) {
  return useQuery({
    // The end too: a month and a week may start on the same midnight.
    queryKey: [...bookingsQueryKey(chargerId ?? ''), start, end],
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

/** The busy intervals of a charger in the week of `monday`. */
export function useBookings(chargerId: string | undefined, monday: string) {
  return useBookingsIn(chargerId, weekRange(monday));
}
