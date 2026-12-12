import type { IncomingMessage, ServerResponse } from 'node:http';
import { performance } from 'node:perf_hooks';

import type { Me } from '@ev/shared';
import { Injectable, type NestMiddleware } from '@nestjs/common';

import { Clock } from '../common/clock';
import { TrafficRecorder } from './traffic-recorder';

/** Express keeps the full URL in `originalUrl`; `url` loses the part a middleware is mounted at. */
type TrackedRequest = IncomingMessage & { originalUrl?: string; user?: Me };

/**
 * Whether a request counts as API traffic (D-204). Health checks do not: an uptime monitor calls
 * them every few minutes, and counting them would wake the database each time to save the count.
 * Neither does the Swagger UI with its files, nor the admin panel, which asks for the activity log
 * every few seconds and would fill the log with itself (D-205).
 */
export function isTracked(path: string): boolean {
  return !/^\/api\/(health|docs|admin)(\/|$|-)/.test(path);
}

/** Hands each answered request to the {@link TrafficRecorder}. */
@Injectable()
export class TrafficMiddleware implements NestMiddleware {
  constructor(
    private readonly recorder: TrafficRecorder,
    private readonly clock: Clock,
  ) {}

  use(request: TrackedRequest, response: ServerResponse, next: () => void): void {
    const path = (request.originalUrl ?? request.url ?? '').split('?')[0] ?? '';
    if (!isTracked(path)) {
      next();
      return;
    }
    const at = this.clock.now();
    // A monotonic timer for the response time; the clock gives only when it happened.
    const started = performance.now();
    response.once('finish', () => {
      this.recorder.record({
        at,
        method: request.method ?? 'GET',
        path,
        status: response.statusCode,
        durationMs: performance.now() - started,
        // Set by the session guard on routes that have one, by the time the answer is sent.
        actor: request.user?.email ?? null,
      });
    });
    next();
  }
}
