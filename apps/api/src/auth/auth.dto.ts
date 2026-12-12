import { LoginRequestSchema, MeSchema, RegisterRequestSchema } from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

/** Body of `POST /api/auth/register`. */
export class RegisterRequestDto extends createZodDto(RegisterRequestSchema) {}

/** Body of `POST /api/auth/login`. */
export class LoginRequestDto extends createZodDto(LoginRequestSchema) {}

/** The signed-in user, for the OpenAPI document. */
export class MeDto extends createZodDto(MeSchema) {}
