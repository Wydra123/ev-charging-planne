import type { DynamicModule } from '@nestjs/common';

import { Clock, type FixedClock } from '../src/common/clock';

export function testClockModule(clock: FixedClock): DynamicModule {
  return {
    module: TestClockModule,
    global: true,
    providers: [{ provide: Clock, useValue: clock }],
    exports: [Clock],
  };
}

class TestClockModule {}
