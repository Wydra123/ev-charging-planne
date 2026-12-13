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

export class AdminOverviewDto extends createZodDto(AdminOverviewSchema) {}

export class ActivityQueryDto extends createZodDto(ActivityQuerySchema) {}

export class ActivityListDto extends createZodDto(ActivityListSchema) {}

export class AdminReservationDto extends createZodDto(AdminReservationSchema) {}

export class AdminCancelResultDto extends createZodDto(AdminCancelResultSchema) {}

export class AdminUserDto extends createZodDto(AdminUserSchema) {}

export class UserIdParamDto extends createZodDto(z.object({ id: z.uuid() })) {}

export class AdminEmailRequestDto extends createZodDto(AdminEmailRequestSchema) {}
