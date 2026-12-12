import { BestWindowResponseSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';

/** Every length of a charger's cleanest free window, e.g. to refresh them after a reservation. */
export function bestFreeWindowsQueryKey(chargerId: string) {
  return ['chargers', chargerId, 'best-window'] as const;
}

/**
 * The cleanest window of `hours` in the next 48 hours when the charger is free, from
 * `GET /api/chargers/:id/best-window` (D-182). Nothing is asked until both are picked.
 */
export function useBestFreeWindow(chargerId: string | undefined, hours: number | undefined) {
  return useQuery({
    queryKey: [...bestFreeWindowsQueryKey(chargerId ?? ''), hours],
    queryFn: ({ signal }) =>
      // Runs only with both (`enabled`).
      apiFetch(`/api/chargers/${chargerId ?? ''}/best-window?hours=${hours ?? ''}`, {
        schema: BestWindowResponseSchema,
        signal,
      }),
    enabled: chargerId !== undefined && hours !== undefined,
    // A charger booked all the way through has no window (503); the tip is only a hint.
    retry: false,
  });
}
