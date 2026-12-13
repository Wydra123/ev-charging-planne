import type { ActivityEntry, ActivityQuery } from '@ev/shared';

import type { ApiRequest } from '../../traffic/domain/api-request';

export function requestEntry(request: ApiRequest): ActivityEntry {
  return {
    at: request.at.toISOString(),
    source: 'API',
    action: 'api.request',
    ok: request.status < 400,
    actor: request.actor,
    details: {
      method: request.method,
      path: request.path,
      status: request.status,
      ms: Math.round(request.durationMs),
    },
  };
}

export function activityFeed(
  stored: ActivityEntry[],
  requests: ApiRequest[],
  query: ActivityQuery,
): ActivityEntry[] {
  return [...stored, ...requests.map(requestEntry)]
    .filter((entry) => !query.source || entry.source === query.source)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, query.limit);
}
