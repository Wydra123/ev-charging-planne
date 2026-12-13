import { MAX_CHARGING_HOURS, MIN_CHARGING_HOURS } from '@ev/shared';
import {
  ChoicesFor,
  DefaultFor,
  MessageFor,
  Question,
  QuestionSet,
  ValidateFor,
} from 'nest-commander';

import { ChargersService } from '../chargers/chargers.service';
import { Clock } from '../common/clock';
import { RESERVATION_SLOT_MINUTES } from '../reservations/domain/validate-reservation';
import { InvalidStartTimeError } from './reserve-input.errors';
import { formatUkTime, parseUkTime, UK_TIME_FORMAT } from './uk-time';

export const RESERVE_QUESTIONS = 'reserve';

export interface ReserveInput {
  charger: string;
  start: string;
  hours: string;
}

export interface ReserveAnswers extends ReserveInput {
  confirm?: boolean;
}

const SLOT_MS = RESERVATION_SLOT_MINUTES * 60 * 1000;

@QuestionSet({ name: RESERVE_QUESTIONS })
export class ReserveQuestions {
  constructor(
    private readonly chargers: ChargersService,
    private readonly clock: Clock,
  ) {}

  @Question({ type: 'list', name: 'charger', message: 'Charger' })
  parseCharger(value: string): string {
    return value;
  }

  @ChoicesFor({ name: 'charger' })
  async chargerChoices(): Promise<{ name: string; value: string }[]> {
    const chargers = await this.chargers.list();
    return chargers.map((charger) => ({
      name: `${charger.code} — ${charger.name}, ${charger.city} (${charger.powerKw} kW)`,
      value: charger.code,
    }));
  }

  @Question({ type: 'input', name: 'start', message: `Start (${UK_TIME_FORMAT}, UK time)` })
  parseStart(value: string): string {
    return value.trim();
  }

  @DefaultFor({ name: 'start' })
  defaultStart(): string {
    const next = (Math.floor(this.clock.now().getTime() / SLOT_MS) + 1) * SLOT_MS;
    return formatUkTime(new Date(next).toISOString());
  }

  @ValidateFor({ name: 'start' })
  validateStart(value: string): true | string {
    try {
      parseUkTime(value);
      return true;
    } catch (error) {
      if (error instanceof InvalidStartTimeError) {
        return error.message;
      }
      throw error;
    }
  }

  @Question({
    type: 'list',
    name: 'hours',
    message: 'Charging time',
    choices: Array.from({ length: MAX_CHARGING_HOURS - MIN_CHARGING_HOURS + 1 }, (_, index) => {
      const hours = MIN_CHARGING_HOURS + index;
      return { name: `${hours} h`, value: String(hours) };
    }),
  })
  parseHours(value: string): string {
    return value;
  }

  @Question({ type: 'confirm', name: 'confirm', message: 'Reserve?', default: false })
  parseConfirm(value: boolean): boolean {
    return value;
  }

  @MessageFor({ name: 'confirm' })
  confirmMessage(answers: Partial<ReserveInput>): string {
    return `Reserve ${String(answers.charger)} from ${String(answers.start)} UK time for ${String(answers.hours)} h?`;
  }
}
