import { BestWindowResponseSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';

export function bestFreeWindowsQueryKey(chargerId: string) {
  return ['chargers', chargerId, 'best-window'] as const;
}

export function useBestFreeWindow(chargerId: string | undefined, hours: number | undefined) {
  return useQuery({
    queryKey: [...bestFreeWindowsQueryKey(chargerId ?? ''), hours],
    queryFn: ({ signal }) =>
      apiFetch(`/api/chargers/${chargerId ?? ''}/best-window?hours=${hours ?? ''}`, {
        schema: BestWindowResponseSchema,
        signal,
      }),
    enabled: chargerId !== undefined && hours !== undefined,
    retry: false,
  });
}
