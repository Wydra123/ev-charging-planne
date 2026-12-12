import { type Me, MeSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';

import { env } from '@/lib/env';

export const ME_QUERY_KEY = ['me'] as const;

/** The signed-in account, or `null` for a visitor without a session (401). */
async function fetchMe(): Promise<Me | null> {
  // The session is an httpOnly cookie of the API's origin; `include` sends it cross-origin.
  const response = await fetch(new URL('/api/me', env.VITE_API_URL), { credentials: 'include' });
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`GET /api/me failed with HTTP ${response.status}`);
  }
  return MeSchema.parse(await response.json());
}

/**
 * Who is signed in, from `GET /api/me` (D-143). A plain `fetch` like `useHealth` until the typed
 * API client (T5.4); sign-in and sign-out build on it in T5.4a.
 */
export function useMe() {
  return useQuery({ queryKey: ME_QUERY_KEY, queryFn: fetchMe });
}
