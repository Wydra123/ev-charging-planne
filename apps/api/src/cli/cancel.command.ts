import { Command, CommandRunner } from 'nest-commander';

import { ReservationIdParamDto } from '../reservations/reservation.dto';
import { ReservationsService } from '../reservations/reservations.service';
import { CliOutput } from './cli-output';
import { ClientIdStore } from './client-id-store';

/**
 * `ev cancel <id>`: the same as `DELETE /api/reservations/:id` for the CLI's client id (D-23).
 * A started reservation exits with 2, an unknown or foreign one with 1 (D-31).
 */
@Command({
  name: 'cancel',
  arguments: '<id>',
  description: 'Cancel one of your reservations (id from ev reservations)',
})
export class CancelCommand extends CommandRunner {
  constructor(
    private readonly reservations: ReservationsService,
    private readonly clientIds: ClientIdStore,
    private readonly output: CliOutput,
  ) {
    super();
  }

  async run([id]: string[]): Promise<void> {
    try {
      // The same rule as the HTTP path: anything but a UUID is invalid input, not "not found".
      const params = ReservationIdParamDto.schema.parse({ id });
      await this.reservations.cancel(await this.clientIds.getOrCreate(), params.id);
      // Cancelling twice is a no-op in the service, so the message fits both cases.
      this.output.print(`Reservation ${params.id} is cancelled.`);
    } catch (error) {
      this.output.fail(error);
    }
  }
}
