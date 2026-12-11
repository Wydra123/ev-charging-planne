import type { HealthResponse } from '@ev/shared';
import { Controller, Get } from '@nestjs/common';

import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /**
   * Always 200 while the process is alive (D-110): the hosting health check must not restart
   * the API because of a database outage. The database state is reported in the body.
   */
  @Get()
  check(): Promise<HealthResponse> {
    return this.health.check();
  }
}
