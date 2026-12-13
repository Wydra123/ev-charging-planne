import { AdminReservationSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiFetch } from '@/lib/api/client';

export const ADMIN_RESERVATIONS_QUERY_KEY = ['admin', 'reservations'] as const;

/** How often the list refreshes while the panel is open: check-ins and no-shows change it. */
export const ADMIN_RESERVATIONS_REFRESH_MS = 30_000;

const AdminReservationListSchema = z.array(AdminReservationSchema);

/**
 * `GET /api/admin/reservations` (D-206): the last 30 days and everything ahead. The sidebar counts
 * the no-shows from it too, so every view of the panel shares this query.
 */
export function useAdminReservations() {
  return useQuery({
    queryKey: ADMIN_RESERVATIONS_QUERY_KEY,
    queryFn: ({ signal }) =>
      apiFetch('/api/admin/reservations', { schema: AdminReservationListSchema, signal }),
    refetchInterval: ADMIN_RESERVATIONS_REFRESH_MS,
  });
}
