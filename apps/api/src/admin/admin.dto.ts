import {
  ActivityListSchema,
  AdminEmailRequestSchema,
  ActivityQuerySchema,
  AdminCancelResultSchema,
  AdminOverviewSchema,
  AdminReservationSchema,
  AdminUserSchema,
} from '@ev/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Response of `GET /api/admin/overview` (D-205). */
export class AdminOverviewDto extends createZodDto(AdminOverviewSchema) {}

/** Query of `GET /api/admin/activity`. */
export class ActivityQueryDto extends createZodDto(ActivityQuerySchema) {}

/** Response of `GET /api/admin/activity`. */
export class ActivityListDto extends createZodDto(ActivityListSchema) {}

/** A reservation in the admin panel (D-206). */
export class AdminReservationDto extends createZodDto(AdminReservationSchema) {}

/** Response of `POST /api/admin/reservations/:id/cancel` (D-207). */
export class AdminCancelResultDto extends createZodDto(AdminCancelResultSchema) {}

/** An account in the admin panel (D-208). */
export class AdminUserDto extends createZodDto(AdminUserSchema) {}

/** Path of the account endpoints: anything but a UUID is a 400, not a 404 (D-132). */
export class UserIdParamDto extends createZodDto(z.object({ id: z.uuid() })) {}

/** Body of `POST /api/admin/users/:id/email` (D-210). */
export class AdminEmailRequestDto extends createZodDto(AdminEmailRequestSchema) {}
