import { Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';

import { CronSecretGuard } from './cron-secret.guard';
import { type ReminderRun, RemindersService } from './reminders.service';

@ApiExcludeController()
@Controller('internal/reminders')
@UseGuards(CronSecretGuard)
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  @Post('run')
  @HttpCode(HttpStatus.OK)
  run(): Promise<ReminderRun> {
    return this.reminders.runDue();
  }
}
