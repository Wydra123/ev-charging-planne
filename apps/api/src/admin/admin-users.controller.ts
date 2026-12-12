import type { AdminUser, Me } from '@ev/shared';
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { AdminGuard } from '../auth/admin.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { JSON_ONLY_NOTE, UNAUTHENTICATED } from '../auth/openapi-examples';
import { SessionGuard } from '../auth/session.guard';
import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import { AdminEmailRequestDto, AdminUserDto, UserIdParamDto } from './admin.dto';
import { AdminUsersService } from './admin-users.service';
import {
  ADMIN_EMAIL_EXAMPLE,
  ADMIN_NOT_BLOCKABLE,
  ADMIN_ONLY,
  EMAIL_NOT_SENT,
  INVALID_ADMIN_EMAIL,
  INVALID_USER_ID,
  USER_NOT_FOUND,
} from './openapi-examples';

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

  /**
   * Blocks the account's new reservations until unblocked (D-209). Its reservations so far stay.
   * Admins cannot be blocked. Logged in the activity log.
   */
  @Post(':id/block')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: AdminUserDto.Output, description: JSON_ONLY_NOTE })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, '`id` is not a UUID.', INVALID_USER_ID)
  @ApiErrorResponse(
    HttpStatus.FORBIDDEN,
    'The caller is not an admin, or the account is an admin.',
    ADMIN_NOT_BLOCKABLE,
  )
  @ApiErrorResponse(HttpStatus.NOT_FOUND, 'No account has this id.', USER_NOT_FOUND)
  block(@CurrentUser() admin: Me, @Param() params: UserIdParamDto): Promise<AdminUser> {
    return this.usersService.block(admin, params.id);
  }

  /** Lifts every block of the account, also the one after no-shows (D-209). Logged. */
  @Post(':id/unblock')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: AdminUserDto.Output, description: JSON_ONLY_NOTE })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, '`id` is not a UUID.', INVALID_USER_ID)
  @ApiErrorResponse(HttpStatus.NOT_FOUND, 'No account has this id.', USER_NOT_FOUND)
  unblock(@CurrentUser() admin: Me, @Param() params: UserIdParamDto): Promise<AdminUser> {
    return this.usersService.unblock(admin, params.id);
  }

  /** Sends the user an e-mail the admin wrote (D-210); logged with its subject. */
  @Post(':id/email')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiBody({
    type: AdminEmailRequestDto,
    examples: { noShow: { summary: 'The no-show template', value: ADMIN_EMAIL_EXAMPLE } },
  })
  @ApiNoContentResponse({ description: 'Sent.' })
  @ApiErrorResponse(
    HttpStatus.BAD_REQUEST,
    '`id` is not a UUID, or the subject or the body is empty or too long.',
    INVALID_ADMIN_EMAIL,
  )
  @ApiErrorResponse(HttpStatus.NOT_FOUND, 'No account has this id.', USER_NOT_FOUND)
  @ApiErrorResponse(
    HttpStatus.SERVICE_UNAVAILABLE,
    'The mail service did not take the e-mail.',
    EMAIL_NOT_SENT,
  )
  email(
    @CurrentUser() admin: Me,
    @Param() params: UserIdParamDto,
    @Body() body: AdminEmailRequestDto,
  ): Promise<void> {
    return this.usersService.email(admin, params.id, body);
  }
}
