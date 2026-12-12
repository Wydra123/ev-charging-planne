import type { ActivityEntry, ActivityQuery } from '@ev/shared';

import type { ApiRequest } from '../../traffic/domain/api-request';

/** An answered API request as an entry of the activity log; a 4xx or 5xx answer is not `ok`. */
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

/**
 * The activity log as the admin panel shows it (D-205): the stored entries together with the
 * latest API requests, which are kept in memory only (D-204), newest first, of the source asked
 * for and at most `limit` of them.
 */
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
