import { z } from 'zod';

/** Response of `GET /api/health`. */
export const HealthResponseSchema = z.object({
  /** `degraded` means the API is up but a dependency (the database) is not. */
  status: z.enum(['ok', 'degraded']),
  db: z.enum(['ok', 'error']),
  version: z.string(),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
