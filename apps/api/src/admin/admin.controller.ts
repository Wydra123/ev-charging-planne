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

/** The admin panel (design `Admin`, D-148): only for accounts with the ADMIN role. */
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

  /** The state of the API, the database and the services, with today's figures (D-205). */
  @Get('overview')
  // Live figures: no cache may keep them.
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: AdminOverviewDto.Output })
  overview(): Promise<AdminOverview> {
    return this.adminService.overview();
  }

  /**
   * The latest events (D-203) together with the latest API requests (D-204), newest first.
   */
  @Get('activity')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: ActivityListDto.Output })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, 'The query has a wrong shape.', INVALID_ACTIVITY_QUERY)
  activity(@Query() query: ActivityQueryDto): Promise<ActivityList> {
    return this.adminService.activity(query);
  }
}
