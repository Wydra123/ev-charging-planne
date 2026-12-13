import { AdminUserSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiFetch } from '@/lib/api/client';

export const ADMIN_USERS_QUERY_KEY = ['admin', 'users'] as const;

const AdminUserListSchema = z.array(AdminUserSchema);

/** `GET /api/admin/users` (D-208): every account with its reservations and no-shows. */
export function useAdminUsers() {
  return useQuery({
    queryKey: ADMIN_USERS_QUERY_KEY,
    queryFn: ({ signal }) => apiFetch('/api/admin/users', { schema: AdminUserListSchema, signal }),
  });
}
