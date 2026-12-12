import type { Me, UpdateNotificationsRequest } from '@ev/shared';
import { Body, Controller, HttpStatus, Patch, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';

import { MeDto } from '../auth/auth.dto';
import { CurrentUser } from '../auth/current-user.decorator';
import { JSON_ONLY_NOTE, UNAUTHENTICATED } from '../auth/openapi-examples';
import { SessionGuard } from '../auth/session.guard';
import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import { UpdateNotificationsRequestDto } from './notifications.dto';
import { RemindersService } from './reminders.service';

const TWO_HOURS: UpdateNotificationsRequest = { remindLeadMin: 120 };
const TURNED_OFF: UpdateNotificationsRequest = { remindLeadMin: null };
/** A lead that is not one of the choices. */
const INVALID_LEAD = UpdateNotificationsRequestDto.schema.safeParse({ remindLeadMin: 45 }).error;

/** The signed-in user's reminder settings (D-193), next to the rest of the account. */
@ApiTags('auth')
// The security scheme `cookie` declared by `addCookieAuth` in openapi.ts (the `ev_session` cookie).
@ApiCookieAuth()
@ApiErrorResponse(
  HttpStatus.UNAUTHORIZED,
  'Not signed in, or the session has expired.',
  UNAUTHENTICATED,
)
@Controller('me/notifications')
@UseGuards(SessionGuard)
export class NotificationsController {
  constructor(private readonly reminders: RemindersService) {}

  /**
   * Sets how long before the start reminder e-mails go out, or turns them off with `null`. A new
   * lead also moves the reminders of upcoming reservations that have not gone out. Returns the
   * whole account.
   */
  @Patch()
  @ApiBody({
    type: UpdateNotificationsRequestDto,
    examples: {
      twoHours: { summary: 'Two hours before the start', value: TWO_HOURS },
      off: { summary: 'No reminders', value: TURNED_OFF },
    },
  })
  @ApiOkResponse({ type: MeDto.Output })
  @ApiErrorResponse(
    HttpStatus.BAD_REQUEST,
    `A lead other than 30, 60, 120 or 1440 minutes. ${JSON_ONLY_NOTE}`,
    INVALID_LEAD,
  )
  update(@CurrentUser() user: Me, @Body() body: UpdateNotificationsRequestDto): Promise<Me> {
    return this.reminders.updateNotifications(user, body);
  }
}
