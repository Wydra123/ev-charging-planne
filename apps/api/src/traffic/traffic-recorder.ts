import { Injectable, Logger, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';

import { type ApiRequest, hourStart } from './domain/api-request';
import { type HourTraffic, TrafficRepository } from './traffic.repository';

export const RECENT_REQUESTS = 200;

export const FLUSH_INTERVAL_MS = 60_000;

type Counts = Omit<HourTraffic, 'hour'>;

@Injectable()
export class TrafficRecorder implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(TrafficRecorder.name);
  private pending = new Map<number, Counts>();
  private readonly latest: ApiRequest[] = [];
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly repository: TrafficRepository) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.flush(), FLUSH_INTERVAL_MS);
    this.timer.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    clearInterval(this.timer);
    await this.flush();
  }

  record(request: ApiRequest): void {
    const hour = hourStart(request.at).getTime();
    this.pending.set(hour, add(this.pending.get(hour), countsOf(request)));
    this.latest.unshift(request);
    this.latest.length = Math.min(this.latest.length, RECENT_REQUESTS);
  }

  recent(): ApiRequest[] {
    return [...this.latest];
  }

  async flush(): Promise<void> {
    if (this.pending.size === 0) {
      return;
    }
    const batch = this.pending;
    this.pending = new Map();
    try {
      await this.repository.add(
        [...batch].map(([hour, counts]) => ({ hour: new Date(hour), ...counts })),
      );
    } catch (error) {
      for (const [hour, counts] of batch) {
        this.pending.set(hour, add(this.pending.get(hour), counts));
      }
      this.logger.warn(
        `API traffic not saved, kept for the next try: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}

function countsOf(request: ApiRequest): Counts {
  return {
    requests: 1,
    clientErrors: request.status >= 400 && request.status < 500 ? 1 : 0,
    serverErrors: request.status >= 500 ? 1 : 0,
    durationMs: Math.round(request.durationMs),
  };
}

function add(counts: Counts | undefined, more: Counts): Counts {
  return {
    requests: (counts?.requests ?? 0) + more.requests,
    clientErrors: (counts?.clientErrors ?? 0) + more.clientErrors,
    serverErrors: (counts?.serverErrors ?? 0) + more.serverErrors,
    durationMs: (counts?.durationMs ?? 0) + more.durationMs,
  };
}
