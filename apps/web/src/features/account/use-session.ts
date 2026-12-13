import { type LoginRequest, type Me, MeSchema, type RegisterRequest } from '@ev/shared';
import { type Query, type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';

import { apiFetch } from '@/lib/api/client';

import { ME_QUERY_KEY } from './use-me';

const notTheAccount = (query: Query) => query.queryKey[0] !== ME_QUERY_KEY[0];

function rememberSession(queryClient: QueryClient, me: Me): void {
  queryClient.setQueryData(ME_QUERY_KEY, me);
  void queryClient.invalidateQueries({ predicate: notTheAccount });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LoginRequest) =>
      apiFetch('/api/auth/login', { method: 'POST', body, schema: MeSchema }),
    onSuccess: (me) => rememberSession(queryClient, me),
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: RegisterRequest) =>
      apiFetch('/api/auth/register', { method: 'POST', body, schema: MeSchema }),
    onSuccess: (me) => rememberSession(queryClient, me),
  });
}

export function useDemoLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch('/api/auth/demo', { method: 'POST', schema: MeSchema }),
    onSuccess: (me) => rememberSession(queryClient, me),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => apiFetch('/api/auth/logout', { method: 'POST' }),
    onSuccess: async () => {
      await navigate('/', { replace: true, flushSync: true });
      queryClient.setQueryData(ME_QUERY_KEY, null);
      await queryClient.resetQueries({ predicate: notTheAccount });
    },
  });
}
