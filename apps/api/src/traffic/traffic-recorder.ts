import { Injectable, Logger, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';

import { type HourTraffic, TrafficRepository } from './traffic.repository';

/** One answered request, as the activity log of the admin panel shows it (D-204). */
export interface ApiRequest {
  at: Date;
  method: string;
  /** Without the query string, which may hold a location (`near=…`, D-187). */
  path: string;
  status: number;
  durationMs: number;
  /** The e-mail of the signed-in user, `null` for a visitor. */
  actor: string | null;
}

/** How many of the latest requests are kept for the panel. */
export const RECENT_REQUESTS = 200;

/** How often the counts go to the database. */
export const FLUSH_INTERVAL_MS = 60_000;

const HOUR_MS = 60 * 60 * 1000;

type Counts = Omit<HourTraffic, 'hour'>;

/** The start of the UTC hour of `at`. */
export function hourStart(at: Date): Date {
  return new Date(Math.floor(at.getTime() / HOUR_MS) * HOUR_MS);
}

/**
 * Counts API requests per hour and keeps the latest ones (D-204). Counting is in memory and goes
 * to the database once a minute, only when there was traffic, so an idle API lets the database
 * sleep (Neon). What was not saved yet is lost if the process dies — at most a minute of counts.
 */
@Injectable()
export class TrafficRecorder implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(TrafficRecorder.name);
  /** Counts not saved yet, by the start of their hour in epoch milliseconds. */
  private pending = new Map<number, Counts>();
  private readonly latest: ApiRequest[] = [];
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly repository: TrafficRepository) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.flush(), FLUSH_INTERVAL_MS);
    // The timer alone must not keep the process (or a test) running.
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

  /** The latest requests since the process started, newest first. */
  recent(): ApiRequest[] {
    return [...this.latest];
  }

  /**
   * Adds the pending counts to the database. When that fails they are kept for the next try, so a
   * moment without the database loses nothing.
   */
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
