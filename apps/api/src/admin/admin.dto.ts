import {
  ActivityListSchema,
  ActivityQuerySchema,
  AdminOverviewSchema,
  AdminReservationSchema,
} from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

/** Response of `GET /api/admin/overview` (D-205). */
export class AdminOverviewDto extends createZodDto(AdminOverviewSchema) {}

/** Query of `GET /api/admin/activity`. */
export class ActivityQueryDto extends createZodDto(ActivityQuerySchema) {}

/** Response of `GET /api/admin/activity`. */
export class ActivityListDto extends createZodDto(ActivityListSchema) {}

/** A reservation in the admin panel (D-206). */
export class AdminReservationDto extends createZodDto(AdminReservationSchema) {}
