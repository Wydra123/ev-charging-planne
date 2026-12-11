import { BestWindowQuerySchema } from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

/** Query of `GET /api/energy/best-window`: `hours` as a whole number 1–6 (R-BE-2). */
export class BestWindowQueryDto extends createZodDto(BestWindowQuerySchema) {}
