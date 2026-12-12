import { UpdateNotificationsRequestSchema } from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

/** Body of `PATCH /api/me/notifications`. */
export class UpdateNotificationsRequestDto extends createZodDto(UpdateNotificationsRequestSchema) {}
