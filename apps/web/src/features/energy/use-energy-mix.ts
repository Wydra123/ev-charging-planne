import { EnergyMixResponseSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';

export const ENERGY_MIX_QUERY_KEY = ['energy', 'mix'] as const;

/** The UK energy mix of today, tomorrow and the day after, from `GET /api/energy/mix`. */
export function useEnergyMix() {
  return useQuery({
    queryKey: ENERGY_MIX_QUERY_KEY,
    queryFn: ({ signal }) =>
      apiFetch('/api/energy/mix', { schema: EnergyMixResponseSchema, signal }),
  });
}
