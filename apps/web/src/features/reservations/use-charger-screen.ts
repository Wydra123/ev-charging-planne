import { ChargerScreenSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';

/** What the charger's screen shows now (D-199): the arrival code and when it changes. */
export function useChargerScreen(chargerId: string) {
  return useQuery({
    queryKey: ['chargers', chargerId, 'screen'],
    queryFn: ({ signal }) =>
      apiFetch(`/api/chargers/${chargerId}/screen`, { schema: ChargerScreenSchema, signal }),
  });
}
