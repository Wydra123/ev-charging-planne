import { type AdminUser, AdminUserSchema } from '@ev/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

import { ADMIN_USERS_QUERY_KEY } from './use-admin-users';

/**
 * `POST /api/admin/users/:id/block` or `/unblock` (D-209). The answer replaces the account in the
 * list; the overview and the log are fetched again for the new entry.
 */
export function useSetBlocked() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ user, blocked }: { user: AdminUser; blocked: boolean }) =>
      apiFetch(`/api/admin/users/${user.id}/${blocked ? 'block' : 'unblock'}`, {
        method: 'POST',
        schema: AdminUserSchema,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData<AdminUser[]>(ADMIN_USERS_QUERY_KEY, (list) =>
        list?.map((user) => (user.id === updated.id ? updated : user)),
      );
      void queryClient.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] === 'admin' && queryKey[1] !== 'users',
      });
    },
    onError: (error) => {
      // A role changed or the account went in the meantime: the row on screen is out of date.
      if (error instanceof ApiError) {
        void queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEY });
      }
    },
  });
}

/** Which explanation a refused block gets. */
export function blockRefusal(error: unknown): 'FORBIDDEN' | 'NOT_FOUND' | 'other' {
  const code = error instanceof ApiError ? error.code : undefined;
  return code === 'FORBIDDEN' || code === 'NOT_FOUND' ? code : 'other';
}
