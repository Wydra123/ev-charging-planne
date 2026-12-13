import { Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';

import { CronSecretGuard } from './cron-secret.guard';
import { type ReminderRun, RemindersService } from './reminders.service';

/**
 * Called by the scheduled job (D-192), not by people, so it is left out of the API documentation;
 * README.md (section Wdrożenie) describes it.
 */
@ApiExcludeController()
@Controller('internal/reminders')
@UseGuards(CronSecretGuard)
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  /** Sends the due reminders and says how many went out and how many failed. */
  @Post('run')
  @HttpCode(HttpStatus.OK)
  run(): Promise<ReminderRun> {
    return this.reminders.runDue();
  }
}
