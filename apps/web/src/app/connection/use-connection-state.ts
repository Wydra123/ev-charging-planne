import {
  type Query,
  type QueryCacheNotifyEvent,
  subscribeToSnapshot,
  useQueryClient,
} from '@tanstack/react-query';
import { useCallback, useState, useSyncExternalStore } from 'react';

import { isConnectionError } from '@/lib/api/errors';

export type ConnectionState = 'online' | 'lost' | 'reconnecting';

export function useConnectionState(): { state: ConnectionState; retry: () => void } {
  const queryClient = useQueryClient();
  const queryCache = queryClient.getQueryCache();
  const [unanswered] = useState(() => new WeakSet<object>());

  const isCutOff = useCallback(
    (query: Query) =>
      query.state.fetchStatus === 'paused' ||
      unanswered.has(query) ||
      isConnectionError(query.state.fetchFailureReason ?? query.state.error),
    [unanswered],
  );

  const state = useSyncExternalStore(
    useCallback(
      (onStoreChange: () => void) =>
        subscribeToSnapshot(
          (listener) =>
            queryCache.subscribe((event) => {
              rememberAnswer(unanswered, event);
              listener();
            }),
          onStoreChange,
        ),
      [queryCache, unanswered],
    ),
    () => connectionState(queryCache.findAll({ type: 'active' }).filter(isCutOff)),
  );

  const retry = useCallback(() => {
    void queryClient.refetchQueries(
      { type: 'active', predicate: isCutOff },
      { cancelRefetch: false },
    );
  }, [queryClient, isCutOff]);

  return { state, retry };
}

function rememberAnswer(unanswered: WeakSet<object>, event: QueryCacheNotifyEvent): void {
  if (event.type !== 'updated') {
    return;
  }
  const { action, query } = event;
  if (action.type === 'failed' || action.type === 'error') {
    if (isConnectionError(action.error)) {
      unanswered.add(query);
    } else {
      unanswered.delete(query);
    }
  } else if (action.type === 'success') {
    unanswered.delete(query);
  }
}

function connectionState(cutOff: Query[]): ConnectionState {
  if (cutOff.length === 0) {
    return 'online';
  }
  return cutOff.some((query) => query.state.fetchStatus === 'fetching') ? 'reconnecting' : 'lost';
}
