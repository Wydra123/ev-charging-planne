import { type AdminUser, AdminUserSchema } from '@ev/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

import { ADMIN_USERS_QUERY_KEY } from './use-admin-users';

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
      if (error instanceof ApiError) {
        void queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEY });
      }
    },
  });
}

export function blockRefusal(error: unknown): 'FORBIDDEN' | 'NOT_FOUND' | 'other' {
  const code = error instanceof ApiError ? error.code : undefined;
  return code === 'FORBIDDEN' || code === 'NOT_FOUND' ? code : 'other';
}
