import type { Me, Reservation } from '@ev/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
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
  CREATE_RESERVATION_EXAMPLE,
  INVALID_RESERVATION_BODY,
  INVALID_RESERVATION_ID,
  RESERVATION_NOT_FOUND,
  RESERVATION_STARTED,
  RULE_VIOLATIONS,
  SLOT_TAKEN,
} from './openapi-examples';
import {
  CreateReservationRequestDto,
  ReservationDto,
  ReservationIdParamDto,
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
