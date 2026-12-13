import type { HealthResponse, LivenessResponse } from '@ev/shared';
import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';

import { HealthResponseDto, LivenessResponseDto } from './health-response.dto';
import { HealthService } from './health.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @ApiOkResponse({
    type: HealthResponseDto.Output,
    description: '`status: degraded` and `db: error` when the database does not answer.',
  })
  check(): Promise<HealthResponse> {
    return this.health.check();
  }

  @Get('live')
  @ApiOkResponse({ type: LivenessResponseDto.Output })
  live(): LivenessResponse {
    return { status: 'ok' };
  }
}
