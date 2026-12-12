import { type LoginRequest, type Me, MeSchema, type RegisterRequest } from '@ev/shared';
import { type Query, type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';

import { apiFetch } from '@/lib/api/client';

import { ME_QUERY_KEY } from './use-me';

/** Every cached answer but the account itself. */
const notTheAccount = (query: Query) => query.queryKey[0] !== ME_QUERY_KEY[0];

/**
 * The new account replaces the old one; answers that depend on who is signed in (e.g. which
 * bookings are mine) load again. The sign-in screen moves on once the account is there.
 */
function rememberSession(queryClient: QueryClient, me: Me): void {
  queryClient.setQueryData(ME_QUERY_KEY, me);
  void queryClient.invalidateQueries({ predicate: notTheAccount });
}

/** `POST /api/auth/login` (D-152). */
export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LoginRequest) =>
      apiFetch('/api/auth/login', { method: 'POST', body, schema: MeSchema }),
    onSuccess: (me) => rememberSession(queryClient, me),
  });
}

/** `POST /api/auth/register`: the new account is signed in at once (D-152). */
export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: RegisterRequest) =>
      apiFetch('/api/auth/register', { method: 'POST', body, schema: MeSchema }),
    onSuccess: (me) => rememberSession(queryClient, me),
  });
}

/** `POST /api/auth/demo`: the shared demo account, without a password (D-157). */
export function useDemoLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch('/api/auth/demo', { method: 'POST', schema: MeSchema }),
    onSuccess: (me) => rememberSession(queryClient, me),
  });
}

/** `POST /api/auth/logout`, then the energy mix as a guest. */
export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => apiFetch('/api/auth/logout', { method: 'POST' }),
    onSuccess: async () => {
      // Off the account's page first, or it would send the visitor on to /login. flushSync: the
      // router renders a new page in a transition, which the account's page would outlive.
      await navigate('/', { replace: true, flushSync: true });
      queryClient.setQueryData(ME_QUERY_KEY, null);
      // Drops what belonged to the account, so the next person at this computer cannot see it.
      await queryClient.resetQueries({ predicate: notTheAccount });
    },
  });
}
