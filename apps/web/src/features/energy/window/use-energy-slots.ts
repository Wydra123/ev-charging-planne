import { EnergySlotsResponseSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';

export const ENERGY_SLOTS_QUERY_KEY = ['energy', 'slots'] as const;

/** Clean share of every half-hour in the next 48 hours, from `GET /api/energy/slots` (D-183). */
export function useEnergySlots() {
  return useQuery({
    queryKey: ENERGY_SLOTS_QUERY_KEY,
    queryFn: ({ signal }) =>
      apiFetch('/api/energy/slots', { schema: EnergySlotsResponseSchema, signal }),
  });
}
