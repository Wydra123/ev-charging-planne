import { Module } from '@nestjs/common';

import { ActivityLog } from './activity-log';
import { ActivityRepository } from './activity.repository';

@Module({
  providers: [ActivityRepository, ActivityLog],
  exports: [ActivityLog, ActivityRepository],
})
export class ActivityModule {}
