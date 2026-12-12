import { ChargerSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiFetch } from '@/lib/api/client';

export const CHARGERS_QUERY_KEY = ['chargers'] as const;

/** `GET /api/chargers` answers with a bare array (D-132). */
const ChargerListSchema = z.array(ChargerSchema);

/** All chargers, ordered by code (D-132). */
export function useChargers() {
  return useQuery({
    queryKey: CHARGERS_QUERY_KEY,
    queryFn: ({ signal }) => apiFetch('/api/chargers', { schema: ChargerListSchema, signal }),
  });
}
