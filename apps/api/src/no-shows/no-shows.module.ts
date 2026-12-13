import { Module } from '@nestjs/common';

import { ActivityModule } from '../activity/activity.module';
import { RemindersModule } from '../reminders/reminders.module';
import { NoShowsController } from './no-shows.controller';
import { NoShowsRepository } from './no-shows.repository';
import { NoShowsService } from './no-shows.service';

@Module({
  imports: [RemindersModule, ActivityModule],
  controllers: [NoShowsController],
  providers: [NoShowsRepository, NoShowsService],
})
export class NoShowsModule {}
