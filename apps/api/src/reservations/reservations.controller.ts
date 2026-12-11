import { CLIENT_ID_HEADER, type Reservation } from '@ev/shared';
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';

import { ClientId } from '../common/client-id/client-id.decorator';
import { ErrorResponseDto } from '../common/errors/error-response.dto';
import {
  CreateReservationRequestDto,
  ReservationDto,
  ReservationIdParamDto,
} from './reservation.dto';
import { ReservationsService } from './reservations.service';

@ApiTags('reservations')
@ApiHeader({
  name: CLIENT_ID_HEADER,
  required: true,
  description: 'Anonymous client id, a UUID v4 generated once by the client (D-24).',
  schema: { type: 'string', format: 'uuid' },
})
@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  /** The caller's reservations: upcoming, past and cancelled, ordered by start (R-BE-4). */
  @Get()
  @ApiOkResponse({ type: ReservationDto.Output, isArray: true })
  @ApiBadRequestResponse({
    type: ErrorResponseDto.Output,
    description: 'MISSING_CLIENT_ID: no valid X-Client-Id.',
  })
  list(@ClientId() clientId: string): Promise<Reservation[]> {
    return this.reservationsService.list(clientId);
  }

  /** Books a charger for the caller (R-BE-4). */
  @Post()
  @ApiCreatedResponse({ type: ReservationDto.Output })
  @ApiBadRequestResponse({
    type: ErrorResponseDto.Output,
    description:
      'VALIDATION_ERROR: the body has a wrong shape; MISSING_CLIENT_ID: no valid X-Client-Id.',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto.Output,
    description: 'NOT_FOUND: no charger has this id.',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto.Output,
    description:
      'SLOT_TAKEN: the charger is reserved at this time; `details.conflict` has the range.',
  })
  @ApiUnprocessableEntityResponse({
    type: ErrorResponseDto.Output,
    description:
      'INVALID_DURATION, INVALID_START_ALIGNMENT, RESERVATION_IN_PAST or RESERVATION_TOO_FAR (D-21).',
  })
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
  @ApiBadRequestResponse({
    type: ErrorResponseDto.Output,
    description: 'VALIDATION_ERROR: `id` is not a UUID; MISSING_CLIENT_ID: no valid X-Client-Id.',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto.Output,
    description: "NOT_FOUND: no reservation with this id, or it is another client's.",
  })
  @ApiConflictResponse({
    type: ErrorResponseDto.Output,
    description: 'RESERVATION_STARTED: the reservation has already started.',
  })
  cancel(@ClientId() clientId: string, @Param() params: ReservationIdParamDto): Promise<void> {
    return this.reservationsService.cancel(clientId, params.id);
  }
}
