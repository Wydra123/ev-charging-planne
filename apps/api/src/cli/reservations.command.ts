import { Command, CommandRunner, Option } from 'nest-commander';
import pc from 'picocolors';

import { Clock } from '../common/clock';
import { ReservationsService } from '../reservations/reservations.service';
import { ClientIdStore } from './client-id-store';
import { CliOutput } from './cli-output';
import { formatReservations } from './format-reservations';

interface ReservationsOptions {
  json?: boolean;
}

/** `ev reservations`: the same data as `GET /api/reservations` for the CLI's client id (D-05, D-24). */
@Command({ name: 'reservations', description: 'List your reservations' })
export class ReservationsCommand extends CommandRunner {
  constructor(
    private readonly reservations: ReservationsService,
    private readonly clientIds: ClientIdStore,
    private readonly clock: Clock,
    private readonly output: CliOutput,
  ) {
    super();
  }

  async run(_params: string[], options: ReservationsOptions = {}): Promise<void> {
    try {
      const clientId = await this.clientIds.getOrCreate();
      const reservations = await this.reservations.list(clientId);
      if (options.json) {
        this.output.print(JSON.stringify(reservations, null, 2));
        return;
      }
      this.output.print(
        [
          formatReservations(reservations, this.clock.now(), pc),
          pc.dim(`Client id ${clientId} (${this.clientIds.path})`),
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
