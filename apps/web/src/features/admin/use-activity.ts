import { type ActivityEntry, ActivityListSchema, type ActivitySource } from '@ev/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api/client';

export const ACTIVITY_FILTERS = ['all', 'API', 'DB', 'AUTH', 'MAIL', 'ADMIN'] as const;
export type ActivityFilter = (typeof ACTIVITY_FILTERS)[number];

export const ACTIVITY_LIMIT = 50;

export const ACTIVITY_REFRESH_MS = 5_000;

const SOURCES: Record<Exclude<ActivityFilter, 'all'>, ActivitySource[]> = {
  API: ['API'],
  DB: ['DB'],
  AUTH: ['AUTH'],
  MAIL: ['MAIL', 'CRON'],
  ADMIN: ['ADMIN'],
};

function fetchSource(source: ActivitySource | undefined, signal: AbortSignal) {
  const query = new URLSearchParams({ limit: String(ACTIVITY_LIMIT) });
  if (source) {
    query.set('source', source);
  }
  return apiFetch(`/api/admin/activity?${query.toString()}`, {
    schema: ActivityListSchema,
    signal,
  });
}

async function fetchActivity(
  filter: ActivityFilter,
  signal: AbortSignal,
): Promise<ActivityEntry[]> {
  if (filter === 'all') {
    return (await fetchSource(undefined, signal)).entries;
  }
  const lists = await Promise.all(SOURCES[filter].map((source) => fetchSource(source, signal)));
  return lists
    .flatMap((list) => list.entries)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, ACTIVITY_LIMIT);
}

export function useActivity(filter: ActivityFilter, live: boolean) {
  return useQuery({
    queryKey: ['admin', 'activity', filter],
    queryFn: ({ signal }) => fetchActivity(filter, signal),
    refetchInterval: live ? ACTIVITY_REFRESH_MS : false,
    placeholderData: keepPreviousData,
  });
}
