import { BestWindowQuerySchema } from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

export class BestWindowQueryDto extends createZodDto(BestWindowQuerySchema) {}
