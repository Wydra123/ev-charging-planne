import type { AdminUser } from '@ev/shared';
import { Controller, Get, Header, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';

import { AdminGuard } from '../auth/admin.guard';
import { UNAUTHENTICATED } from '../auth/openapi-examples';
import { SessionGuard } from '../auth/session.guard';
import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import { AdminUserDto } from './admin.dto';
import { AdminUsersService } from './admin-users.service';
import { ADMIN_ONLY } from './openapi-examples';

/** Accounts in the admin panel (design `Admin`, D-208). */
@ApiTags('admin')
@ApiCookieAuth()
@ApiErrorResponse(
  HttpStatus.UNAUTHORIZED,
  'Not signed in, or the session has expired.',
  UNAUTHENTICATED,
)
@ApiErrorResponse(HttpStatus.FORBIDDEN, 'The account is not an admin.', ADMIN_ONLY)
@Controller('admin/users')
@UseGuards(SessionGuard, AdminGuard)
export class AdminUsersController {
  constructor(private readonly usersService: AdminUsersService) {}

  /** Every account with its reservations and no-shows, the newest first (D-208). */
  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: AdminUserDto.Output, isArray: true })
  list(): Promise<AdminUser[]> {
    return this.usersService.list();
  }
}
