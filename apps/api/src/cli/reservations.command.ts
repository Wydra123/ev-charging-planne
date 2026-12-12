import { Command, CommandRunner, Option } from 'nest-commander';
import pc from 'picocolors';

import { Clock } from '../common/clock';
import { ReservationsService } from '../reservations/reservations.service';
import { CliOutput } from './cli-output';
import { CliSession } from './cli-session';
import { formatReservations } from './format-reservations';

interface ReservationsOptions {
  json?: boolean;
}

/** `ev reservations`: the same data as `GET /api/reservations` for the signed-in user (D-05, D-145). */
@Command({ name: 'reservations', description: 'List your reservations' })
export class ReservationsCommand extends CommandRunner {
  constructor(
    private readonly reservations: ReservationsService,
    private readonly session: CliSession,
    private readonly clock: Clock,
    private readonly output: CliOutput,
  ) {
    super();
  }

  async run(_params: string[], options: ReservationsOptions = {}): Promise<void> {
    try {
      const user = await this.session.user();
      const reservations = await this.reservations.list(user.id);
      if (options.json) {
        this.output.print(JSON.stringify(reservations, null, 2));
        return;
      }
      this.output.print(
        [
          formatReservations(reservations, this.clock.now(), pc),
          pc.dim(`Signed in as ${user.email}`),
        ].join('\n'),
      );
    } catch (error) {
      this.output.fail(error);
    }
  }

  @Option({ flags: '--json', description: 'print the API response as JSON instead of a table' })
  parseJson(): boolean {
    return true;
  }
}
