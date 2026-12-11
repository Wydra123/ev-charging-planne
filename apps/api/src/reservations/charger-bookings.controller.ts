import { type Booking, CLIENT_ID_HEADER, MAX_BOOKINGS_RANGE_DAYS } from '@ev/shared';
import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';

import { ChargerIdParamDto } from '../chargers/charger.dto';
import { OptionalClientId } from '../common/client-id/client-id.decorator';
import { ErrorResponseDto } from '../common/errors/error-response.dto';
import { BookingDto, BookingsQueryDto } from './reservation.dto';
import { ReservationsService } from './reservations.service';

/**
 * Busy times of a charger. Lives with reservations (its data) under the chargers path: reservations
 * already depend on chargers, so the chargers module cannot depend back on them.
 */
@ApiTags('chargers')
@Controller('chargers')
export class ChargerBookingsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  /** Active reservations overlapping `[from, to)`, as ranges only (R-FE-5, D-25). */
  @Get(':id/bookings')
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiQuery({ name: 'from', schema: { type: 'string', format: 'date-time' } })
  @ApiQuery({
    name: 'to',
    schema: { type: 'string', format: 'date-time' },
    description: `After \`from\`, at most ${MAX_BOOKINGS_RANGE_DAYS} days later.`,
  })
  @ApiHeader({
    name: CLIENT_ID_HEADER,
    required: false,
    description: 'Optional; marks the caller’s own reservations with `mine: true`.',
    schema: { type: 'string', format: 'uuid' },
  })
  @ApiOkResponse({ type: BookingDto.Output, isArray: true })
  @ApiBadRequestResponse({
    type: ErrorResponseDto.Output,
    description:
      'VALIDATION_ERROR: bad `id`, `from` or `to`; MISSING_CLIENT_ID: X-Client-Id is not a UUID v4.',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto.Output,
    description: 'NOT_FOUND: no charger has this id.',
  })
  list(
    @Param() params: ChargerIdParamDto,
    @Query() query: BookingsQueryDto,
    @OptionalClientId() clientId: string | undefined,
  ): Promise<Booking[]> {
    return this.reservationsService.listBookings(params.id, query, clientId);
  }
}
