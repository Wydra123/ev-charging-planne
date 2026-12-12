import { type Me, MeSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

export const ME_QUERY_KEY = ['me'] as const;

/** The signed-in account, or `null` for a visitor without a session. */
async function fetchMe(signal: AbortSignal): Promise<Me | null> {
  try {
    return await apiFetch('/api/me', { schema: MeSchema, signal });
  } catch (error) {
    if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') {
      return null;
    }
    throw error;
  }
}

/** Who is signed in, from `GET /api/me` (D-143); sign-in and sign-out build on it in T5.4a. */
export function useMe() {
  return useQuery({ queryKey: ME_QUERY_KEY, queryFn: ({ signal }) => fetchMe(signal) });
}
