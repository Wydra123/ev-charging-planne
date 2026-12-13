import { ChargerSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiFetch } from '@/lib/api/client';

export const CHARGERS_QUERY_KEY = ['chargers'] as const;

const ChargerListSchema = z.array(ChargerSchema);

export function useChargers() {
  return useQuery({
    queryKey: CHARGERS_QUERY_KEY,
    queryFn: ({ signal }) => apiFetch('/api/chargers', { schema: ChargerListSchema, signal }),
  });
}
