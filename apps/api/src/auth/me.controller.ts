import type { Me } from '@ev/shared';
import { Body, Controller, Get, HttpStatus, Patch, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';

import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import { MeDto, UpdateMeRequestDto } from './auth.dto';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import {
  APPEARANCE_EXAMPLE,
  DEMO_READ_ONLY,
  EMAIL_CHANGE,
  JSON_ONLY_NOTE,
  PERSONAL_DATA_EXAMPLE,
  UNAUTHENTICATED,
} from './openapi-examples';
import { SessionGuard } from './session.guard';

/** The signed-in user's own account. */
@ApiTags('auth')
// The security scheme `cookie` declared by `addCookieAuth` in openapi.ts (the `ev_session` cookie).
@ApiCookieAuth()
@ApiErrorResponse(
  HttpStatus.UNAUTHORIZED,
  'Not signed in, or the session has expired.',
  UNAUTHENTICATED,
)
@Controller('me')
@UseGuards(SessionGuard)
export class MeController {
  constructor(private readonly auth: AuthService) {}

  /** Who is signed in; the web app asks this before opening reservations (D-143). */
  @Get()
  @ApiOkResponse({ type: MeDto.Output })
  me(@CurrentUser() user: Me): Me {
    return user;
  }

  /**
   * Changes only the fields sent: the name, the phone, the theme or the colour mode (D-147);
   * `null` clears the last name or the phone. Returns the whole account.
   */
  @Patch()
  @ApiBody({
    type: UpdateMeRequestDto,
    examples: {
      personalData: { summary: 'The personal data form', value: PERSONAL_DATA_EXAMPLE },
      appearance: { summary: 'A theme and a colour mode', value: APPEARANCE_EXAMPLE },
    },
  })
  @ApiOkResponse({ type: MeDto.Output })
  @ApiErrorResponse(
    HttpStatus.BAD_REQUEST,
    'An invalid value, no field at all, or a field that cannot be changed here, such as the ' +
      `e-mail (D-150). ${JSON_ONLY_NOTE}`,
    EMAIL_CHANGE,
  )
  @ApiErrorResponse(
    HttpStatus.FORBIDDEN,
    'The personal data of the shared demo account cannot change; its theme and mode can (D-146).',
    DEMO_READ_ONLY,
  )
  update(@CurrentUser() user: Me, @Body() body: UpdateMeRequestDto): Promise<Me> {
    return this.auth.updateMe(user, body);
  }
}
