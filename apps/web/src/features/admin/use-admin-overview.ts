import { AdminOverviewSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';

/** How often the overview refreshes while it is open. */
export const OVERVIEW_REFRESH_MS = 30_000;

/** `GET /api/admin/overview` (D-205), refreshed every 30 s. */
export function useAdminOverview() {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: ({ signal }) =>
      apiFetch('/api/admin/overview', { schema: AdminOverviewSchema, signal }),
    refetchInterval: OVERVIEW_REFRESH_MS,
  });
}
