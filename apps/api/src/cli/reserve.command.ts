import { type Charger, CreateReservationRequestSchema } from '@ev/shared';
import { Inject } from '@nestjs/common';
import { Command, CommandRunner, InquirerService, Option } from 'nest-commander';
import pc from 'picocolors';

import { ChargersService } from '../chargers/chargers.service';
import { ReservationsService } from '../reservations/reservations.service';
import { SlotTakenError } from '../reservations/slot-taken.error';
import { CLI_INTERACTIVE } from './cli-config';
import { CliOutput } from './cli-output';
import { CliSession } from './cli-session';
import { formatConflictHint, formatReservedConfirmation } from './format-reservation';
import { MissingReserveOptionsError, UnknownChargerCodeError } from './reserve-input.errors';
import { RESERVE_QUESTIONS, type ReserveAnswers, type ReserveInput } from './reserve.questions';
import { parseUkTime, UK_TIME_FORMAT } from './uk-time';

interface ReserveOptions extends Partial<ReserveInput> {
  json?: boolean;
}

const INPUT_KEYS = ['charger', 'start', 'hours'] as const;

/**
 * `ev reserve --charger <code> --start "<YYYY-MM-DD HH:mm>" --hours <n>`: the same as
 * `POST /api/reservations` for the signed-in user, with the start in UK time (D-141).
 * Missing options are asked for in a terminal.
 */
@Command({ name: 'reserve', description: 'Reserve a charger (asks for missing options)' })
export class ReserveCommand extends CommandRunner {
  constructor(
    private readonly chargers: ChargersService,
    private readonly reservations: ReservationsService,
    private readonly session: CliSession,
    private readonly inquirer: InquirerService,
    @Inject(CLI_INTERACTIVE) private readonly interactive: boolean,
    private readonly output: CliOutput,
  ) {
    super();
  }

  async run(_params: string[], options: ReserveOptions = {}): Promise<void> {
    try {
      // Before the wizard, so it does not ask four questions only to say "sign in" at the end.
      const user = await this.session.user();
      const input = await this.collectInput(options);
      if (!input) {
        this.output.print('Nothing reserved.');
        return;
      }
      const charger = await this.findCharger(input.charger);
      // The same schema as the HTTP body, then the same service: the booking rules and their
      // errors (exit 1) are the API's (D-31).
      const request = CreateReservationRequestSchema.parse({
        chargerId: charger.id,
        start: parseUkTime(input.start).toISOString(),
        hours: Number(input.hours),
      });
      const reservation = await this.reservations.create(user.id, request);
      this.output.print(
        options.json
          ? JSON.stringify(reservation, null, 2)
          : formatReservedConfirmation(reservation, pc),
      );
    } catch (error) {
      this.output.fail(
        error,
        error instanceof SlotTakenError ? formatConflictHint(error.conflict) : undefined,
      );
    }
  }

  /** The options, completed by the wizard if some are missing; `undefined` if not confirmed. */
  private async collectInput(options: ReserveOptions): Promise<ReserveInput | undefined> {
    const { charger, start, hours } = options;
    if (charger !== undefined && start !== undefined && hours !== undefined) {
      return { charger, start, hours };
    }
    if (!this.interactive) {
      const missing = INPUT_KEYS.filter((key) => options[key] === undefined);
      throw new MissingReserveOptionsError(missing.map((key) => `--${key}`));
    }
    const given = Object.fromEntries(
      INPUT_KEYS.filter((key) => options[key] !== undefined).map((key) => [key, options[key]]),
    ) as Partial<ReserveAnswers>;
    const answers = await this.inquirer.ask<ReserveAnswers>(RESERVE_QUESTIONS, given);
    return answers.confirm === true ? answers : undefined;
  }

  /** Charger codes are matched case-insensitively (`ldn-01` is `LDN-01`). */
  private async findCharger(code: string): Promise<Charger> {
    const chargers = await this.chargers.list();
    const wanted = code.trim().toUpperCase();
    const charger = chargers.find((candidate) => candidate.code.toUpperCase() === wanted);
    if (!charger) {
      throw new UnknownChargerCodeError(
        code,
        chargers.map((candidate) => candidate.code),
      );
    }
    return charger;
  }

  @Option({ flags: '--charger <code>', description: 'charger code, e.g. LDN-01 (see ev chargers)' })
  parseCharger(value: string): string {
    return value;
  }

  @Option({ flags: '--start <time>', description: `start in UK time, "${UK_TIME_FORMAT}"` })
  parseStart(value: string): string {
    return value;
  }

  @Option({ flags: '--hours <hours>', description: 'charging time in whole hours, 1–6' })
  parseHours(value: string): string {
    return value;
  }

  @Option({ flags: '--json', description: 'print the API response as JSON instead of text' })
  parseJson(): boolean {
    return true;
  }
}
