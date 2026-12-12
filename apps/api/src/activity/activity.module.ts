import { Module } from '@nestjs/common';

import { ActivityLog } from './activity-log';
import { ActivityRepository } from './activity.repository';

/** The admin's activity log (D-203), for the modules whose events it keeps and the panel. */
@Module({
  providers: [ActivityRepository, ActivityLog],
  exports: [ActivityLog, ActivityRepository],
})
export class ActivityModule {}
