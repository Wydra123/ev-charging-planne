import type { AdminCancelResult, AdminReservation, Me } from '@ev/shared';
import {
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiParam, ApiTags } from '@nestjs/swagger';

import { AdminGuard } from '../auth/admin.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { JSON_ONLY_NOTE, UNAUTHENTICATED } from '../auth/openapi-examples';
import { SessionGuard } from '../auth/session.guard';
import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import { ReservationIdParamDto } from '../reservations/reservation.dto';
import {
  INVALID_RESERVATION_ID,
  RESERVATION_NOT_FOUND,
  SLOT_TAKEN,
} from '../reservations/openapi-examples';
import { AdminCancelResultDto, AdminReservationDto } from './admin.dto';
import { AdminReservationsService } from './admin-reservations.service';
import {
  ADMIN_ONLY,
  NOT_A_NO_SHOW,
  RESERVATION_ALREADY_CANCELLED,
  RESERVATION_STARTED,
} from './openapi-examples';

/** Reservations in the admin panel (design `Admin`, D-206). */
@ApiTags('admin')
@ApiCookieAuth()
@ApiErrorResponse(
  HttpStatus.UNAUTHORIZED,
  'Not signed in, or the session has expired.',
  UNAUTHENTICATED,
)
@ApiErrorResponse(HttpStatus.FORBIDDEN, 'The account is not an admin.', ADMIN_ONLY)
@Controller('admin/reservations')
@UseGuards(SessionGuard, AdminGuard)
export class AdminReservationsController {
  constructor(private readonly reservationsService: AdminReservationsService) {}

  /** Every reservation from 30 days ago on, with its client, the latest start first (D-206). */
  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: AdminReservationDto.Output, isArray: true })
  list(): Promise<AdminReservation[]> {
    return this.reservationsService.list();
  }

  /**
   * Corrects a no-show: the client was there (D-206). The reservation is active again and no longer
   * counts towards the no-show limit; a block it caused is lifted. Logged in the activity log.
   */
  @Post(':id/attended')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: AdminReservationDto.Output, description: JSON_ONLY_NOTE })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, '`id` is not a UUID.', INVALID_RESERVATION_ID)
  @ApiErrorResponse(HttpStatus.NOT_FOUND, 'No reservation has this id.', RESERVATION_NOT_FOUND)
  @ApiErrorResponse(
    HttpStatus.CONFLICT,
    'Not a no-show, or someone else booked the freed charger for that time.',
    NOT_A_NO_SHOW,
    SLOT_TAKEN,
  )
  markAttended(
    @CurrentUser() admin: Me,
    @Param() params: ReservationIdParamDto,
  ): Promise<AdminReservation> {
    return this.reservationsService.markAttended(admin, params.id);
  }

  /**
   * Cancels a reservation that has not started and e-mails its client (D-207); the cancellation
   * stands when the e-mail fails (`emailed: false`). Logged in the activity log.
   */
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: AdminCancelResultDto.Output, description: JSON_ONLY_NOTE })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, '`id` is not a UUID.', INVALID_RESERVATION_ID)
  @ApiErrorResponse(HttpStatus.NOT_FOUND, 'No reservation has this id.', RESERVATION_NOT_FOUND)
  @ApiErrorResponse(
    HttpStatus.CONFLICT,
    'Cancelled already, or it has started.',
    RESERVATION_ALREADY_CANCELLED,
    RESERVATION_STARTED,
  )
  cancel(
    @CurrentUser() admin: Me,
    @Param() params: ReservationIdParamDto,
  ): Promise<AdminCancelResult> {
    return this.reservationsService.cancel(admin, params.id);
  }
}
