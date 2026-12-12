import { Module } from '@nestjs/common';

import { ChargersModule } from '../chargers/chargers.module';
import { ClockModule } from '../common/clock.module';
import { DatabaseModule } from '../database/database.module';
import { EnergyModule } from '../energy/energy.module';
import { ReservationsModule } from '../reservations/reservations.module';
import { CancelCommand } from './cancel.command';
import { ChargersCommand } from './chargers.command';
import { CliConfigModule } from './cli-config.module';
import { CliOutput } from './cli-output';
import { ClientIdStore } from './client-id-store';
import { MixCommand } from './mix.command';
import { ReservationsCommand } from './reservations.command';
import { ReserveCommand } from './reserve.command';
import { ReserveQuestions } from './reserve.questions';
import { WindowCommand } from './window.command';

/** Root module of the CLI: the same services as the HTTP app, without the HTTP layer (D-05). */
@Module({
  imports: [
    CliConfigModule,
    ClockModule,
    // Connects lazily, on the first query: `ev mix` and `ev window` never open a connection.
    DatabaseModule,
    EnergyModule,
    ChargersModule,
    ReservationsModule,
  ],
  providers: [
    CliOutput,
    ClientIdStore,
    MixCommand,
    WindowCommand,
    ChargersCommand,
    ReservationsCommand,
    ReserveCommand,
    ReserveQuestions,
    CancelCommand,
  ],
})
export class CliModule {}
