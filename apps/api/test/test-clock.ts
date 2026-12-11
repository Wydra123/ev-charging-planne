import type { DynamicModule } from '@nestjs/common';

import { Clock, type FixedClock } from '../src/common/clock';

/** Stands in for `ClockModule` in e2e tests, so the app sees the test's fixed time. */
export function testClockModule(clock: FixedClock): DynamicModule {
  return {
    module: TestClockModule,
    global: true,
    providers: [{ provide: Clock, useValue: clock }],
    exports: [Clock],
  };
}

class TestClockModule {}
