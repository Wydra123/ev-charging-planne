import { z } from 'zod';

const EnvSchema = z.object({
  /**
   * Origin of the API without the `/api` prefix, only for setups where the API has an origin of its
   * own on the same site, e.g. the API's Docker image run locally on port 3100. Left out, the app calls `/api` on the page's
   * own origin: Vercel passes it on to Render, the Vite dev server to the local API (D-181).
   */
  VITE_API_ORIGIN: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z
      .url({ error: 'VITE_API_ORIGIN must be the API origin, e.g. https://api.ev.example.com' })
      .optional(),
  ),
});

// Fails at startup with a clear message instead of sending requests to a broken address.
export const env = EnvSchema.parse(import.meta.env);

/**
 * Where requests go: the configured API origin, or the page's own. The session cookie is
 * `SameSite=Lax` (D-152), so a browser keeps it only from an API on the same site as the page.
 */
export function apiOrigin(): string {
  return env.VITE_API_ORIGIN ?? window.location.origin;
}
