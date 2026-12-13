import { AdminReservationSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiFetch } from '@/lib/api/client';

export const ADMIN_RESERVATIONS_QUERY_KEY = ['admin', 'reservations'] as const;

export const ADMIN_RESERVATIONS_REFRESH_MS = 30_000;

const AdminReservationListSchema = z.array(AdminReservationSchema);

export function useAdminReservations() {
  return useQuery({
    queryKey: ADMIN_RESERVATIONS_QUERY_KEY,
    queryFn: ({ signal }) =>
      apiFetch('/api/admin/reservations', { schema: AdminReservationListSchema, signal }),
    refetchInterval: ADMIN_RESERVATIONS_REFRESH_MS,
  });
}
