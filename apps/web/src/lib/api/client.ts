import { ErrorResponseSchema } from '@ev/shared';
import type { z } from 'zod';

import { apiOrigin } from '@/lib/env';

import { ApiError, NetworkError } from './errors';

type ApiPath = `/api/${string}`;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  /** Sent as JSON. */
  body?: unknown;
  /** From TanStack Query, so a cancelled query aborts its request. */
  signal?: AbortSignal;
}

/**
 * Calls the API and checks the answer against a shared schema (D-31, D-143). Throws `ApiError`
 * when the API answers with an error and `NetworkError` when it does not answer at all. Without
 * a schema the body is ignored, e.g. for `204 No Content`.
 */
export async function apiFetch<T>(
  path: ApiPath,
  options: RequestOptions & { schema: z.ZodType<T> },
): Promise<T>;
export async function apiFetch(path: ApiPath, options?: RequestOptions): Promise<undefined>;
export async function apiFetch<T>(
  path: ApiPath,
  { method = 'GET', body, signal, schema }: RequestOptions & { schema?: z.ZodType<T> } = {},
): Promise<T | undefined> {
  const request = `${method} ${path}`;
  const response = await send(request, new URL(path, apiOrigin()), {
    method,
    signal,
    // The session is an httpOnly cookie of the API's origin; `include` sends it cross-origin.
    credentials: 'include',
    // The API takes changes only as JSON (D-143), which a form on another site cannot send, so
    // a change says so even without a body (sign-out, the demo account; D-152).
    headers: method === 'GET' ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    throw await toApiError(request, response);
  }
  if (!schema) {
    return undefined;
  }
  const parsed = schema.safeParse(await readJson(response));
  if (!parsed.success) {
    throw new ApiError(
      response.status,
      'INTERNAL_ERROR',
      `Unexpected response to ${request}`,
      undefined,
      { cause: parsed.error },
    );
  }
  return parsed.data;
}

async function send(request: string, url: URL, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    // A cancelled query is not a lost connection; TanStack Query expects the AbortError as is.
    // By name: the DOMException may come from another realm (e.g. jsdom's in tests).
    if (isAbort(error)) {
      throw error;
    }
    throw new NetworkError(`No answer to ${request}`, { cause: error });
  }
}

function isAbort(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError'
  );
}

async function toApiError(request: string, response: Response): Promise<ApiError> {
  const body = await readJson(response);
  const parsed = ErrorResponseSchema.safeParse(body);
  if (parsed.success) {
    const { code, message, details } = parsed.data.error;
    return new ApiError(response.status, code, message, details);
  }
  return new ApiError(
    response.status,
    'INTERNAL_ERROR',
    `HTTP ${response.status} without an API error body from ${request}`,
    undefined,
    { cause: parsed.error },
  );
}

/** The body as JSON, or `undefined` when it is not JSON (e.g. a proxy's HTML error page). */
async function readJson(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    return undefined;
  }
}
