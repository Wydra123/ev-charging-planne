import {
  type Query,
  type QueryCacheNotifyEvent,
  subscribeToSnapshot,
  useQueryClient,
} from '@tanstack/react-query';
import { useCallback, useState, useSyncExternalStore } from 'react';

import { isConnectionError } from '@/lib/api/errors';

/**
 * `lost`: something on screen cannot reach the API; `reconnecting`: the same, while a new try
 * (TanStack Query's own retry or the banner's button) is under way.
 */
export type ConnectionState = 'online' | 'lost' | 'reconnecting';

/**
 * Whether the API can be reached, read from the queries of what is on screen (D-163). A query is
 * cut off while the browser holds it back offline, and from a try that got no answer until a try
 * that gets one (data or an API error).
 */
export function useConnectionState(): { state: ConnectionState; retry: () => void } {
  const queryClient = useQueryClient();
  const queryCache = queryClient.getQueryCache();
  // A new fetch of a query without data wipes its error, so the query's state alone would drop
  // the banner during every new try (the button, back to the tab, back online) and bring it back.
  // `object`: only identity matters, and cache events type their query with `any`.
  const [unanswered] = useState(() => new WeakSet<object>());

  const isCutOff = useCallback(
    (query: Query) =>
      // Offline, TanStack Query pauses a query instead of sending it: the page would load forever.
      query.state.fetchStatus === 'paused' ||
      unanswered.has(query) ||
      // A failure from before the banner was on screen.
      isConnectionError(query.state.fetchFailureReason ?? query.state.error),
    [unanswered],
  );

  const state = useSyncExternalStore(
    useCallback(
      (onStoreChange: () => void) =>
        // Batched like TanStack Query's own hooks: the cache changes while other components render.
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
    // Without cancelling: a try that is under way may still get through.
    void queryClient.refetchQueries(
      { type: 'active', predicate: isCutOff },
      { cancelRefetch: false },
    );
  }, [queryClient, isCutOff]);

  return { state, retry };
}

/** Every failed try (also one TanStack Query will retry) and every answer updates the memory. */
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
