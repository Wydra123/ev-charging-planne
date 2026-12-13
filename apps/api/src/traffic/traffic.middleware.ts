import type { IncomingMessage, ServerResponse } from 'node:http';
import { performance } from 'node:perf_hooks';

import type { Me } from '@ev/shared';
import { Injectable, type NestMiddleware } from '@nestjs/common';

import { Clock } from '../common/clock';
import { TrafficRecorder } from './traffic-recorder';

type TrackedRequest = IncomingMessage & { originalUrl?: string; user?: Me };

export function isTracked(path: string): boolean {
  return !/^\/api\/(health|docs|admin)(\/|$|-)/.test(path);
}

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
    const started = performance.now();
    response.once('finish', () => {
      this.recorder.record({
        at,
        method: request.method ?? 'GET',
        path,
        status: response.statusCode,
        durationMs: performance.now() - started,
        actor: request.user?.email ?? null,
      });
    });
    next();
  }
}
