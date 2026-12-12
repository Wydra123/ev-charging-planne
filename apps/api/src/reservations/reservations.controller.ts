import type { Me, Reservation } from '@ev/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../auth/current-user.decorator';
import { UNAUTHENTICATED } from '../auth/openapi-examples';
import { SessionGuard } from '../auth/session.guard';
import { CHARGER_NOT_FOUND } from '../chargers/openapi-examples';
import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import {
  CHECK_IN_CODE_EXAMPLE,
  CHECK_IN_CONFLICTS,
  CHECK_IN_LOCATION_EXAMPLE,
  CHECK_IN_REFUSALS,
  CREATE_RESERVATION_EXAMPLE,
  INVALID_CHECK_IN_BODY,
  INVALID_REMINDER_BODY,
  INVALID_RESERVATION_BODY,
  INVALID_RESERVATION_ID,
  REMINDER_OFF_EXAMPLE,
  RESERVATION_NOT_FOUND,
  RESERVATION_STARTED,
  RESERVATIONS_BLOCKED,
  RULE_VIOLATIONS,
  SLOT_TAKEN,
  TOO_MANY_CODE_ATTEMPTS,
} from './openapi-examples';
import {
  CheckInRequestDto,
  CreateReservationRequestDto,
  ReservationDto,
  ReservationIdParamDto,
  UpdateReminderRequestDto,
} from './reservation.dto';
import { ReservationsService } from './reservations.service';

@ApiTags('reservations')
// The security scheme `cookie` declared by `addCookieAuth` in openapi.ts (the `ev_session` cookie).
@ApiCookieAuth()
@ApiErrorResponse(
  HttpStatus.UNAUTHORIZED,
  'Not signed in, or the session has expired.',
  UNAUTHENTICATED,
)
@Controller('reservations')
@UseGuards(SessionGuard)
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  /** The caller's reservations: upcoming, past and cancelled, ordered by start (R-BE-4). */
  @Get()
  @ApiOkResponse({ type: ReservationDto.Output, isArray: true })
  list(@CurrentUser() user: Me): Promise<Reservation[]> {
    return this.reservationsService.list(user.id);
  }

  /** Books a charger for the caller (R-BE-4). */
  @Post()
  @ApiBody({
    type: CreateReservationRequestDto,
    examples: {
      twoHours: { summary: 'Two hours from 10:00 UTC', value: CREATE_RESERVATION_EXAMPLE },
    },
  })
  @ApiCreatedResponse({ type: ReservationDto.Output })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, 'The body has a wrong shape.', INVALID_RESERVATION_BODY)
  @ApiErrorResponse(
    HttpStatus.FORBIDDEN,
    'New reservations are blocked: for 7 days after 3 no-shows in 30 days (D-198), or by an ' +
      'admin until unblocked (`details.reason: admin`, D-209).',
    RESERVATIONS_BLOCKED,
  )
  @ApiErrorResponse(HttpStatus.NOT_FOUND, 'No charger has this id.', CHARGER_NOT_FOUND)
  @ApiErrorResponse(
    HttpStatus.CONFLICT,
    'The charger is reserved at this time; `details.conflict` has the range.',
    SLOT_TAKEN,
  )
  @ApiErrorResponse(
    HttpStatus.UNPROCESSABLE_ENTITY,
    'The time breaks a booking rule (D-21).',
    ...RULE_VIOLATIONS,
  )
  create(@CurrentUser() user: Me, @Body() body: CreateReservationRequestDto): Promise<Reservation> {
    return this.reservationsService.create(user.id, body);
  }

  /**
   * Turns the e-mail reminder of the caller's reservation on or off (D-193). Turned on, it is due
   * at the account's lead before the start; one that has gone out does not change.
   */
  @Patch(':id/reminder')
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiBody({
    type: UpdateReminderRequestDto,
    examples: { off: { summary: 'No reminder', value: REMINDER_OFF_EXAMPLE } },
  })
  @ApiOkResponse({ type: ReservationDto.Output })
  @ApiErrorResponse(
    HttpStatus.BAD_REQUEST,
    '`id` is not a UUID, or the body has a wrong shape.',
    INVALID_REMINDER_BODY,
  )
  @ApiErrorResponse(
    HttpStatus.NOT_FOUND,
    "No reservation with this id, or it is another user's.",
    RESERVATION_NOT_FOUND,
  )
  @ApiErrorResponse(
    HttpStatus.CONFLICT,
    'The reservation has already started.',
    RESERVATION_STARTED,
  )
  setReminder(
    @CurrentUser() user: Me,
    @Param() params: ReservationIdParamDto,
    @Body() body: UpdateReminderRequestDto,
  ): Promise<Reservation> {
    return this.reservationsService.setReminder(user.id, params.id, body.remind);
  }

  /**
   * Confirms that the caller is at the charger (D-149): from 15 minutes before the start to 15 after
   * it, by a location within 150 m (not stored) or by the 4-digit code on the charger's screen.
   * Confirming again changes nothing.
   */
  @Post(':id/check-in')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiBody({
    type: CheckInRequestDto,
    examples: {
      location: { summary: 'At the charger', value: CHECK_IN_LOCATION_EXAMPLE },
      code: { summary: "The code on the charger's screen", value: CHECK_IN_CODE_EXAMPLE },
    },
  })
  @ApiOkResponse({ type: ReservationDto.Output })
  @ApiErrorResponse(
    HttpStatus.BAD_REQUEST,
    '`id` is not a UUID, or the body has a wrong shape.',
    INVALID_CHECK_IN_BODY,
  )
  @ApiErrorResponse(
    HttpStatus.NOT_FOUND,
    "No reservation with this id, or it is another user's.",
    RESERVATION_NOT_FOUND,
  )
  @ApiErrorResponse(
    HttpStatus.CONFLICT,
    'The reservation is cancelled, or it is not 15 minutes around its start.',
    ...CHECK_IN_CONFLICTS,
  )
  @ApiErrorResponse(
    HttpStatus.UNPROCESSABLE_ENTITY,
    'Too far from the charger, or not its code.',
    ...CHECK_IN_REFUSALS,
  )
  @ApiErrorResponse(
    HttpStatus.TOO_MANY_REQUESTS,
    'Five wrong codes for this reservation; the location still works.',
    TOO_MANY_CODE_ATTEMPTS,
  )
  checkIn(
    @CurrentUser() user: Me,
    @Param() params: ReservationIdParamDto,
    @Body() body: CheckInRequestDto,
  ): Promise<Reservation> {
    return this.reservationsService.checkIn(user.id, params.id, body);
  }

  /** Cancels the caller's reservation before it starts; the reservation is kept (D-23). */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiNoContentResponse({ description: 'Cancelled, or it already was.' })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, '`id` is not a UUID.', INVALID_RESERVATION_ID)
  @ApiErrorResponse(
    HttpStatus.NOT_FOUND,
    "No reservation with this id, or it is another user's.",
    RESERVATION_NOT_FOUND,
  )
  @ApiErrorResponse(
    HttpStatus.CONFLICT,
    'The reservation has already started.',
    RESERVATION_STARTED,
  )
  cancel(@CurrentUser() user: Me, @Param() params: ReservationIdParamDto): Promise<void> {
    return this.reservationsService.cancel(user.id, params.id);
  }
}
