import type { ActivityList, AdminOverview } from '@ev/shared';
import { Controller, Get, Header, HttpStatus, Query, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';

import { AdminGuard } from '../auth/admin.guard';
import { UNAUTHENTICATED } from '../auth/openapi-examples';
import { SessionGuard } from '../auth/session.guard';
import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import { ActivityListDto, ActivityQueryDto, AdminOverviewDto } from './admin.dto';
import { AdminService } from './admin.service';
import { ADMIN_ONLY, INVALID_ACTIVITY_QUERY } from './openapi-examples';

@ApiTags('admin')
@ApiCookieAuth()
@ApiErrorResponse(
  HttpStatus.UNAUTHORIZED,
  'Not signed in, or the session has expired.',
  UNAUTHENTICATED,
)
@ApiErrorResponse(HttpStatus.FORBIDDEN, 'The account is not an admin.', ADMIN_ONLY)
@Controller('admin')
@UseGuards(SessionGuard, AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: AdminOverviewDto.Output })
  overview(): Promise<AdminOverview> {
    return this.adminService.overview();
  }

  @Get('activity')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: ActivityListDto.Output })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, 'The query has a wrong shape.', INVALID_ACTIVITY_QUERY)
  activity(@Query() query: ActivityQueryDto): Promise<ActivityList> {
    return this.adminService.activity(query);
  }
}
