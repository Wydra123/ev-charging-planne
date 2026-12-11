import { z } from 'zod';

const EnvSchema = z.object({
  /** Origin of the API without the `/api` prefix, e.g. `http://localhost:3000`. */
  VITE_API_URL: z.url({ error: 'VITE_API_URL must be the API origin, e.g. http://localhost:3000' }),
});

// Fails at startup with a clear message instead of sending requests to "undefined/api/…".
export const env = EnvSchema.parse(import.meta.env);
