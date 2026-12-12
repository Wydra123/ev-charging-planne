import { Module } from '@nestjs/common';

import { AuthCoreModule } from '../auth/auth-core.module';
import { ChargersModule } from '../chargers/chargers.module';
import { ClockModule } from '../common/clock.module';
import { DatabaseModule } from '../database/database.module';
import { EnergyModule } from '../energy/energy.module';
import { ReservationsModule } from '../reservations/reservations.module';
import { CancelCommand } from './cancel.command';
import { ChargersCommand } from './chargers.command';
import { CliConfigModule } from './cli-config.module';
import { CliOutput } from './cli-output';
import { CliSession } from './cli-session';
import { ClientIdStore } from './client-id-store';
import { LoginCommand } from './login.command';
import { LoginQuestions } from './login.questions';
import { LogoutCommand } from './logout.command';
import { MixCommand } from './mix.command';
import { ReservationsCommand } from './reservations.command';
import { ReserveCommand } from './reserve.command';
import { ReserveQuestions } from './reserve.questions';
import { CliSessionStore } from './session-store';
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
    AuthCoreModule,
  ],
  providers: [
    CliOutput,
    ClientIdStore,
    CliSessionStore,
    CliSession,
    MixCommand,
    WindowCommand,
    ChargersCommand,
    ReservationsCommand,
    ReserveCommand,
    ReserveQuestions,
    CancelCommand,
    LoginCommand,
    LoginQuestions,
    LogoutCommand,
  ],
})
export class CliModule {}
