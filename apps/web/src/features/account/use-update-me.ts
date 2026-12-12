import {
  type Me,
  MeSchema,
  type UpdateMeRequest,
  type UpdateNotificationsRequest,
} from '@ev/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { RESERVATIONS_QUERY_KEY } from '@/features/reservations/use-reservations';
import { apiFetch } from '@/lib/api/client';

import { ME_QUERY_KEY } from './use-me';

function patchMe(body: UpdateMeRequest): Promise<Me> {
  return apiFetch('/api/me', { method: 'PATCH', body, schema: MeSchema });
}

/** `PATCH /api/me` (D-156); the answer is the whole account, which replaces the cached one. */
export function useUpdateMe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: patchMe,
    onSuccess: (me) => queryClient.setQueryData(ME_QUERY_KEY, me),
  });
}

/**
 * Saves the theme or the mode as soon as it is picked (D-147, D-156). The page repaints at once
 * (`ThemeSync` follows the cached account, D-160) and goes back if the API refuses.
 */
export function useUpdateAppearance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Pick<UpdateMeRequest, 'theme' | 'colorMode'>) => patchMe(body),
    onMutate: async (body) => {
      // An answer still on its way must not paint the old look back over the new one.
      await queryClient.cancelQueries({ queryKey: ME_QUERY_KEY });
      const before = queryClient.getQueryData<Me | null>(ME_QUERY_KEY);
      if (before) {
        queryClient.setQueryData<Me>(ME_QUERY_KEY, { ...before, ...body });
      }
      return { before };
    },
    onError: (_error, _body, context) => {
      if (context?.before) {
        queryClient.setQueryData(ME_QUERY_KEY, context.before);
      }
    },
    onSuccess: (me) => queryClient.setQueryData(ME_QUERY_KEY, me),
  });
}

/**
 * `PATCH /api/me/notifications` (D-193), saved as soon as it is picked, like the look. The card
 * shows the choice at once and goes back if the API refuses; the reservations are fetched again,
 * because a new lead moves their reminders.
 */
export function useUpdateNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateNotificationsRequest) =>
      apiFetch('/api/me/notifications', { method: 'PATCH', body, schema: MeSchema }),
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: ME_QUERY_KEY });
      const before = queryClient.getQueryData<Me | null>(ME_QUERY_KEY);
      if (before) {
        queryClient.setQueryData<Me>(ME_QUERY_KEY, { ...before, ...body });
      }
      return { before };
    },
    onError: (_error, _body, context) => {
      if (context?.before) {
        queryClient.setQueryData(ME_QUERY_KEY, context.before);
      }
    },
    onSuccess: (me) => {
      queryClient.setQueryData(ME_QUERY_KEY, me);
      void queryClient.invalidateQueries({ queryKey: RESERVATIONS_QUERY_KEY });
    },
  });
}
