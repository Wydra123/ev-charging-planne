import { AdminOverviewSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';

export const OVERVIEW_REFRESH_MS = 30_000;

export function useAdminOverview() {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: ({ signal }) =>
      apiFetch('/api/admin/overview', { schema: AdminOverviewSchema, signal }),
    refetchInterval: OVERVIEW_REFRESH_MS,
  });
}
