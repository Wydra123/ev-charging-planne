import { HealthResponseSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';

/** Status of the API and its database, from `GET /api/health`. */
export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => apiFetch('/api/health', { schema: HealthResponseSchema, signal }),
  });
}
