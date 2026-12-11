import type { Reservation } from '@ev/shared';
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { CHARGER_NOT_FOUND } from '../chargers/openapi-examples';
import { ApiClientIdHeader } from '../common/client-id/api-client-id-header.decorator';
import { ClientId } from '../common/client-id/client-id.decorator';
import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import {
  CREATE_RESERVATION_EXAMPLE,
  INVALID_RESERVATION_BODY,
  INVALID_RESERVATION_ID,
  MISSING_CLIENT_ID,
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
@ApiClientIdHeader(true)
@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  /** The caller's reservations: upcoming, past and cancelled, ordered by start (R-BE-4). */
  @Get()
  @ApiOkResponse({ type: ReservationDto.Output, isArray: true })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, 'No valid X-Client-Id.', MISSING_CLIENT_ID)
  list(@ClientId() clientId: string): Promise<Reservation[]> {
    return this.reservationsService.list(clientId);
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
  @ApiErrorResponse(
    HttpStatus.BAD_REQUEST,
    'The body has a wrong shape, or there is no valid X-Client-Id.',
    INVALID_RESERVATION_BODY,
    MISSING_CLIENT_ID,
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
  create(
    @ClientId() clientId: string,
    @Body() body: CreateReservationRequestDto,
  ): Promise<Reservation> {
    return this.reservationsService.create(clientId, body);
  }

  /** Cancels the caller's reservation before it starts; the reservation is kept (D-23). */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiNoContentResponse({ description: 'Cancelled, or it already was.' })
  @ApiErrorResponse(
    HttpStatus.BAD_REQUEST,
    '`id` is not a UUID, or there is no valid X-Client-Id.',
    INVALID_RESERVATION_ID,
    MISSING_CLIENT_ID,
  )
  @ApiErrorResponse(
    HttpStatus.NOT_FOUND,
    "No reservation with this id, or it is another client's.",
    RESERVATION_NOT_FOUND,
  )
  @ApiErrorResponse(
    HttpStatus.CONFLICT,
    'The reservation has already started.',
    RESERVATION_STARTED,
  )
  cancel(@ClientId() clientId: string, @Param() params: ReservationIdParamDto): Promise<void> {
    return this.reservationsService.cancel(clientId, params.id);
  }
}
