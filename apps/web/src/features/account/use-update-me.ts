import { type Me, MeSchema, type UpdateMeRequest } from '@ev/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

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
