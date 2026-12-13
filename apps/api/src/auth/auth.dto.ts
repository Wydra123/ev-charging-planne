import {
  LoginRequestSchema,
  MeSchema,
  RegisterRequestSchema,
  UpdateMeRequestSchema,
} from '@ev/shared';
import { createZodDto } from 'nestjs-zod';

export class RegisterRequestDto extends createZodDto(RegisterRequestSchema) {}

export class LoginRequestDto extends createZodDto(LoginRequestSchema) {}

export class UpdateMeRequestDto extends createZodDto(UpdateMeRequestSchema) {}

export class MeDto extends createZodDto(MeSchema) {}
