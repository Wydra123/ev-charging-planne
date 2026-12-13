import type { AdminEmailRequest } from '@ev/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

/**
 * `POST /api/admin/users/:id/email` (D-210). The overview's count of today's e-mails and the log
 * change with it, so both are fetched again.
 */
export function useSendEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, message }: { userId: string; message: AdminEmailRequest }) =>
      apiFetch(`/api/admin/users/${userId}/email`, { method: 'POST', body: message }),
    onSettled: () =>
      queryClient.invalidateQueries({
        predicate: ({ queryKey }) =>
          queryKey[0] === 'admin' && (queryKey[1] === 'overview' || queryKey[1] === 'activity'),
      }),
  });
}

/** Which explanation a message that did not go out gets. */
export function sendRefusal(error: unknown): 'UPSTREAM_UNAVAILABLE' | 'NOT_FOUND' | 'other' {
  const code = error instanceof ApiError ? error.code : undefined;
  return code === 'UPSTREAM_UNAVAILABLE' || code === 'NOT_FOUND' ? code : 'other';
}
