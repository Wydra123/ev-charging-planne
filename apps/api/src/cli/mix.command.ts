import { Command, CommandRunner, Option } from 'nest-commander';
import pc from 'picocolors';

import { EnergyService } from '../energy/energy.service';
import { CliOutput } from './cli-output';
import { formatMix } from './format-mix';

interface MixOptions {
  json?: boolean;
}

/** `ev mix`: the same data as `GET /api/energy/mix` (D-05). */
@Command({
  name: 'mix',
  description: 'Show the GB energy mix for today, tomorrow and the day after',
})
export class MixCommand extends CommandRunner {
  constructor(
    private readonly energy: EnergyService,
    private readonly output: CliOutput,
  ) {
    super();
  }

  async run(_params: string[], options: MixOptions = {}): Promise<void> {
    try {
      const mix = await this.energy.getMix();
      this.output.print(options.json ? JSON.stringify(mix, null, 2) : formatMix(mix, pc));
    } catch (error) {
      this.output.fail(error);
    }
  }

  @Option({ flags: '--json', description: 'print the API response as JSON instead of a table' })
  parseJson(): boolean {
    return true;
  }
}
