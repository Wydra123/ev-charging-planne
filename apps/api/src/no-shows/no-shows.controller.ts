import { Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';

import { CronSecretGuard } from '../reminders/cron-secret.guard';
import { type NoShowRun, NoShowsService } from './no-shows.service';

/**
 * Called by the scheduled job with the reminders (D-198), not by people, so it is left out of the
 * API documentation; README.md (section Wdrożenie) describes it.
 */
@ApiExcludeController()
@Controller('internal/no-shows')
@UseGuards(CronSecretGuard)
export class NoShowsController {
  constructor(private readonly noShows: NoShowsService) {}

  /** Marks the no-shows due now and says how many, and how many users got blocked. */
  @Post('run')
  @HttpCode(HttpStatus.OK)
  run(): Promise<NoShowRun> {
    return this.noShows.run();
  }
}
