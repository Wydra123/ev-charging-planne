import { BestWindowQuerySchema, BestWindowResponseSchema } from '@ev/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';

import { apiFetch } from '@/lib/api/client';

/** Hours of charging until the visitor picks others: the design's default. */
export const DEFAULT_HOURS = 3;

export function bestWindowQueryKey(hours: number) {
  return ['energy', 'best-window', hours] as const;
}

/**
 * The cleanest charging window of `hours` within the next 48 hours, from
 * `GET /api/energy/best-window`. While another number of hours loads, the last window stays on
 * screen instead of an empty card.
 */
export function useBestWindow(hours: number) {
  return useQuery({
    queryKey: bestWindowQueryKey(hours),
    queryFn: ({ signal }) =>
      apiFetch(`/api/energy/best-window?hours=${hours}`, {
        schema: BestWindowResponseSchema,
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

/**
 * The hours of charging picked on the page, kept in the address (`/window?hours=4`), so a link or
 * a reload shows the same window. A missing or wrong value means the default. A new pick replaces
 * the address rather than adding to the history, so „back” leaves the page.
 */
export function useChargingHours(): [number, (hours: number) => void] {
  const [params, setParams] = useSearchParams();
  const parsed = BestWindowQuerySchema.safeParse({ hours: params.get('hours') ?? undefined });
  const hours = parsed.success ? parsed.data.hours : DEFAULT_HOURS;

  const setHours = (next: number) =>
    setParams(
      (current) => {
        current.set('hours', String(next));
        return current;
      },
      { replace: true },
    );

  return [hours, setHours];
}
