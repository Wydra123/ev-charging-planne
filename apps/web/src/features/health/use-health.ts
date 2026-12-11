import { type HealthResponse, HealthResponseSchema } from '@ev/shared';
import { useQuery } from '@tanstack/react-query';

import { env } from '../../lib/env';

async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch(new URL('/api/health', env.VITE_API_URL));
  if (!response.ok) {
    throw new Error(`Health check failed with HTTP ${response.status}`);
  }
  return HealthResponseSchema.parse(await response.json());
}

/** Status of the API and its database, from `GET /api/health`. */
export function useHealth() {
  return useQuery({ queryKey: ['health'], queryFn: fetchHealth });
}
