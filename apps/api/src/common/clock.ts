import { Injectable } from '@nestjs/common';

/**
 * Source of the current time. Inject it instead of calling `new Date()` so that time-dependent
 * code can be tested with a {@link FixedClock}. Domain functions take `now` as a parameter.
 */
export abstract class Clock {
  abstract now(): Date;
}

/** The real clock; the only place in the codebase that reads the system time. */
@Injectable()
export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}

/** Clock frozen at a given instant, for tests. */
export class FixedClock extends Clock {
  private current: Date;

  constructor(instant: Date | string) {
    super();
    this.current = new Date(instant);
  }

  now(): Date {
    // A copy, so callers cannot move the clock by mutating the returned Date.
    return new Date(this.current);
  }

  set(instant: Date | string): void {
    this.current = new Date(instant);
  }

  advance(milliseconds: number): void {
    this.current = new Date(this.current.getTime() + milliseconds);
  }
}
