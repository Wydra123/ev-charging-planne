import { HealthResponseSchema } from '@ev/shared';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { z, ZodError } from 'zod';

import { apiUrl, server } from '@/test/msw-server';

import { apiFetch } from './client';
import { ApiError, NetworkError } from './errors';

const HEALTH = { status: 'ok', db: 'ok', version: '1.0.0' } as const;

/** Runs the call and returns what it threw. */
async function rejection(call: Promise<unknown>): Promise<unknown> {
  try {
    await call;
  } catch (error) {
    return error;
  }
  throw new Error('Expected the call to fail');
}

describe('apiFetch', () => {
  it('returns the answer checked against the schema', async () => {
    server.use(http.get(apiUrl('/api/health'), () => HttpResponse.json(HEALTH)));

    await expect(apiFetch('/api/health', { schema: HealthResponseSchema })).resolves.toEqual(
      HEALTH,
    );
  });

  it('calls the API on the page’s own origin, where Vercel and Vite pass /api on (D-181)', async () => {
    server.use(http.get(apiUrl('/api/health'), () => HttpResponse.json(HEALTH)));
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    try {
      await apiFetch('/api/health', { schema: HealthResponseSchema });

      expect(fetchSpy).toHaveBeenCalledWith(
        new URL('http://ev.test/api/health'),
        expect.anything(),
      );
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('sends the session cookie with every request', async () => {
    server.use(http.get(apiUrl('/api/health'), () => HttpResponse.json(HEALTH)));
    // MSW rebuilds the request in Node and drops `credentials`, so look at what fetch was given.
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    try {
      await apiFetch('/api/health', { schema: HealthResponseSchema });

      expect(fetchSpy).toHaveBeenCalledWith(
        expect.any(URL),
        expect.objectContaining({ credentials: 'include' }),
      );
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('sends a body as JSON, which the API requires for changes', async () => {
    let received: { method: string; type: string | null; body: unknown } | undefined;
    server.use(
      http.patch(apiUrl('/api/me'), async ({ request }) => {
        received = {
          method: request.method,
          type: request.headers.get('Content-Type'),
          body: await request.json(),
        };
        return HttpResponse.json({ ok: true });
      }),
    );

    await apiFetch('/api/me', {
      method: 'PATCH',
      body: { theme: 'sakura' },
      schema: z.object({ ok: z.boolean() }),
    });

    expect(received).toEqual({
      method: 'PATCH',
      type: 'application/json',
      body: { theme: 'sakura' },
    });
  });

  it('marks a change without a body as JSON too, and a read not at all', async () => {
    const types: Record<string, string | null> = {};
    server.use(
      http.post(apiUrl('/api/auth/logout'), ({ request }) => {
        types.logout = request.headers.get('Content-Type');
        return new HttpResponse(null, { status: 204 });
      }),
      http.get(apiUrl('/api/health'), ({ request }) => {
        types.health = request.headers.get('Content-Type');
        return HttpResponse.json(HEALTH);
      }),
    );

    await apiFetch('/api/auth/logout', { method: 'POST' });
    await apiFetch('/api/health', { schema: HealthResponseSchema });

    expect(types).toEqual({ logout: 'application/json', health: null });
  });

  it('returns nothing for an answer without content', async () => {
    server.use(
      http.delete(apiUrl('/api/reservations/42'), () => new HttpResponse(null, { status: 204 })),
    );

    await expect(apiFetch('/api/reservations/42', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it("turns the API's error into an ApiError with its code, message and details", async () => {
    server.use(
      http.post(apiUrl('/api/reservations'), () =>
        HttpResponse.json(
          {
            error: {
              code: 'SLOT_TAKEN',
              message: 'The charger is taken at that time.',
              details: { conflict: { start: '2026-12-10T10:00:00Z' } },
            },
          },
          { status: 409 },
        ),
      ),
    );

    const error = await rejection(apiFetch('/api/reservations', { method: 'POST', body: {} }));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: 'SLOT_TAKEN',
      message: 'The charger is taken at that time.',
      details: { conflict: { start: '2026-12-10T10:00:00Z' } },
    });
  });

  it('turns an error page from a proxy into INTERNAL_ERROR with its status', async () => {
    server.use(
      http.get(
        apiUrl('/api/health'),
        () =>
          new HttpResponse('<html>502 Bad Gateway</html>', {
            status: 502,
            headers: { 'Content-Type': 'text/html' },
          }),
      ),
    );

    const error = await rejection(apiFetch('/api/health', { schema: HealthResponseSchema }));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 502, code: 'INTERNAL_ERROR' });
  });

  it('turns an answer that breaks the shared schema into INTERNAL_ERROR, with the reason', async () => {
    server.use(
      http.get(apiUrl('/api/health'), () => HttpResponse.json({ status: 'fine', db: 'ok' })),
    );

    const error = await rejection(apiFetch('/api/health', { schema: HealthResponseSchema }));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 200, code: 'INTERNAL_ERROR' });
    expect((error as ApiError).cause).toBeInstanceOf(ZodError);
  });

  it('throws NetworkError when the API does not answer at all', async () => {
    server.use(http.get(apiUrl('/api/health'), () => HttpResponse.error()));

    const error = await rejection(apiFetch('/api/health', { schema: HealthResponseSchema }));

    expect(error).toBeInstanceOf(NetworkError);
  });

  it('lets a cancelled request end as an abort, not as a lost connection', async () => {
    server.use(
      http.get(apiUrl('/api/health'), async () => {
        await delay('infinite');
        return HttpResponse.json(HEALTH);
      }),
    );
    const controller = new AbortController();

    const call = apiFetch('/api/health', {
      schema: HealthResponseSchema,
      signal: controller.signal,
    });
    controller.abort();
    const error = await rejection(call);

    expect(error).not.toBeInstanceOf(NetworkError);
    expect(error).toMatchObject({ name: 'AbortError' });
  });
});
