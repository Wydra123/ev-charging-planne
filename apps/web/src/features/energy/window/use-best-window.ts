import { BestWindowQuerySchema, BestWindowResponseSchema } from '@ev/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';

import { apiFetch } from '@/lib/api/client';

export const DEFAULT_HOURS = 3;

export function bestWindowQueryKey(hours: number) {
  return ['energy', 'best-window', hours] as const;
}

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
