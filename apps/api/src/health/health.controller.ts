import type { HealthResponse } from '@ev/shared';
import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';

import { HealthResponseDto } from './health-response.dto';
import { HealthService } from './health.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /**
   * Always 200 while the process is alive (D-110): the hosting health check must not restart
   * the API because of a database outage. The database state is reported in the body.
   */
  @Get()
  @ApiOkResponse({
    type: HealthResponseDto.Output,
    description: '`status: degraded` and `db: error` when the database does not answer.',
  })
  check(): Promise<HealthResponse> {
    return this.health.check();
  }
}
