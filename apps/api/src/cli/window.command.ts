import { BestWindowQuerySchema } from '@ev/shared';
import { Command, CommandRunner, Option } from 'nest-commander';
import pc from 'picocolors';

import { EnergyService } from '../energy/energy.service';
import { CliOutput } from './cli-output';
import { formatWindow } from './format-window';

interface WindowOptions {
  hours?: string;
  json?: boolean;
}

/** `ev window --hours <1-6>`: the same data as `GET /api/energy/best-window` (D-05). */
@Command({
  name: 'window',
  description: 'Find the cleanest charging window in the next 48 hours',
})
export class WindowCommand extends CommandRunner {
  constructor(
    private readonly energy: EnergyService,
    private readonly output: CliOutput,
  ) {
    super();
  }

  async run(_params: string[], options: WindowOptions = {}): Promise<void> {
    try {
      // The same schema as the HTTP query, so `0`, `7`, `1.5` or `abc` fail the same way (exit 1).
      const { hours } = BestWindowQuerySchema.parse({ hours: options.hours });
      if (options.json) {
        this.output.print(JSON.stringify(await this.energy.getBestWindow(hours), null, 2));
        return;
      }
      // Both come from one cached fetch, so the sparkline shows the data the window was chosen from.
      const [response, forecast] = await Promise.all([
        this.energy.getBestWindow(hours),
        this.energy.getCleanShareForecast(),
      ]);
      this.output.print(formatWindow(response, forecast, pc));
    } catch (error) {
      this.output.fail(error);
    }
  }

  @Option({
    flags: '--hours <hours>',
    description: 'charging time in whole hours, 1–6',
    required: true,
  })
  parseHours(value: string): string {
    return value;
  }

  @Option({ flags: '--json', description: 'print the API response as JSON instead of text' })
  parseJson(): boolean {
    return true;
  }
}
