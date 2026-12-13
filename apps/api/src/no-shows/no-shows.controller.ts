import { Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';

import { CronSecretGuard } from '../reminders/cron-secret.guard';
import { type NoShowRun, NoShowsService } from './no-shows.service';

@ApiExcludeController()
@Controller('internal/no-shows')
@UseGuards(CronSecretGuard)
export class NoShowsController {
  constructor(private readonly noShows: NoShowsService) {}

  @Post('run')
  @HttpCode(HttpStatus.OK)
  run(): Promise<NoShowRun> {
    return this.noShows.run();
  }
}
