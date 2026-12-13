import { UpdateNotificationsRequestSchema } from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

export class UpdateNotificationsRequestDto extends createZodDto(UpdateNotificationsRequestSchema) {}
