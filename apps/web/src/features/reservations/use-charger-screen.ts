import { ChargerScreenSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';

export function useChargerScreen(chargerId: string) {
  return useQuery({
    queryKey: ['chargers', chargerId, 'screen'],
    queryFn: ({ signal }) =>
      apiFetch(`/api/chargers/${chargerId}/screen`, { schema: ChargerScreenSchema, signal }),
  });
}
