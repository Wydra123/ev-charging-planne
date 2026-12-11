import { Command, CommandRunner, Option } from 'nest-commander';
import pc from 'picocolors';

import { ChargersService } from '../chargers/chargers.service';
import { CliOutput } from './cli-output';
import { formatChargers } from './format-chargers';

interface ChargersOptions {
  json?: boolean;
}

/** `ev chargers`: the same data as `GET /api/chargers` (D-05). */
@Command({ name: 'chargers', description: 'List the chargers' })
export class ChargersCommand extends CommandRunner {
  constructor(
    private readonly chargers: ChargersService,
    private readonly output: CliOutput,
  ) {
    super();
  }

  async run(_params: string[], options: ChargersOptions = {}): Promise<void> {
    try {
      const chargers = await this.chargers.list();
      this.output.print(
        options.json ? JSON.stringify(chargers, null, 2) : formatChargers(chargers, pc),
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
