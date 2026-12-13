import { Command, CommandRunner } from 'nest-commander';

import { ReservationIdParamDto } from '../reservations/reservation.dto';
import { ReservationsService } from '../reservations/reservations.service';
import { CliOutput } from './cli-output';
import { CliSession } from './cli-session';

@Command({
  name: 'cancel',
  arguments: '<id>',
  description: 'Cancel one of your reservations (id from ev reservations)',
})
export class CancelCommand extends CommandRunner {
  constructor(
    private readonly reservations: ReservationsService,
    private readonly session: CliSession,
    private readonly output: CliOutput,
  ) {
    super();
  }

  async run([id]: string[]): Promise<void> {
    try {
      const user = await this.session.user();
      const params = ReservationIdParamDto.schema.parse({ id });
      await this.reservations.cancel(user.id, params.id);
      this.output.print(`Reservation ${params.id} is cancelled.`);
    } catch (error) {
      this.output.fail(error);
    }
  }
}
