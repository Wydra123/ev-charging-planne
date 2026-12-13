import { BookingSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiFetch } from '@/lib/api/client';

import { type Interval, weekRange } from './week-calendar';

export function bookingsQueryKey(chargerId: string) {
  return ['chargers', chargerId, 'bookings'] as const;
}

const BookingListSchema = z.array(BookingSchema);

export function useBookingsIn(chargerId: string | undefined, { start, end }: Interval) {
  return useQuery({
    queryKey: [...bookingsQueryKey(chargerId ?? ''), start, end],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ from: start, to: end });
      return apiFetch(`/api/chargers/${chargerId ?? ''}/bookings?${params.toString()}`, {
        schema: BookingListSchema,
        signal,
      });
    },
    enabled: chargerId !== undefined,
  });
}

export function useBookings(chargerId: string | undefined, monday: string) {
  return useBookingsIn(chargerId, weekRange(monday));
}
