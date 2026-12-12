import type { Me } from '@ev/shared';
import { Controller, Get, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';

import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import { MeDto } from './auth.dto';
import { CurrentUser } from './current-user.decorator';
import { UNAUTHENTICATED } from './openapi-examples';
import { SessionGuard } from './session.guard';

/** The signed-in user's own account. */
@ApiTags('auth')
// The security scheme `cookie` declared by `addCookieAuth` in openapi.ts (the `ev_session` cookie).
@ApiCookieAuth()
@Controller('me')
@UseGuards(SessionGuard)
export class MeController {
  /** Who is signed in; the web app asks this before opening reservations (D-143). */
  @Get()
  @ApiOkResponse({ type: MeDto.Output })
  @ApiErrorResponse(
    HttpStatus.UNAUTHORIZED,
    'Not signed in, or the session has expired.',
    UNAUTHENTICATED,
  )
  me(@CurrentUser() user: Me): Me {
    return user;
  }
}
