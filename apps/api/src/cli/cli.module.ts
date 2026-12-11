import { Module } from '@nestjs/common';

import { ClockModule } from '../common/clock.module';
import { EnergyModule } from '../energy/energy.module';
import { CliOutput } from './cli-output';
import { MixCommand } from './mix.command';
import { WindowCommand } from './window.command';

/** Root module of the CLI: the same services as the HTTP app, without the HTTP layer (D-05). */
@Module({
  imports: [ClockModule, EnergyModule],
  providers: [CliOutput, MixCommand, WindowCommand],
})
export class CliModule {}
