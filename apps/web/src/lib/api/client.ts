import { ErrorResponseSchema } from '@ev/shared';
import type { z } from 'zod';

import { ApiError, NetworkError } from './errors';

type ApiPath = `/api/${string}`;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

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
  const response = await send(request, new URL(path, window.location.origin), {
    method,
    signal,
    credentials: 'include',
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

async function readJson(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    return undefined;
  }
}
