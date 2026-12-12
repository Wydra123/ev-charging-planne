// Bodies and errors shown as examples in the OpenAPI document (ApiErrorResponse renders the
// errors like the API does).
import type { LoginRequest, RegisterRequest } from '@ev/shared';

import { EmailTakenError, InvalidCredentialsError, UnauthenticatedError } from './auth.errors';
import { RegisterRequestDto } from './auth.dto';

export const REGISTER_EXAMPLE: RegisterRequest = {
  firstName: 'Kasia',
  email: 'kasia@example.com',
  password: 'Charge#2026',
};

export const LOGIN_EXAMPLE: LoginRequest = {
  email: REGISTER_EXAMPLE.email,
  password: REGISTER_EXAMPLE.password,
};

/** A password that breaks every character rule of D-150. */
export const WEAK_PASSWORD = RegisterRequestDto.schema.safeParse({
  ...REGISTER_EXAMPLE,
  password: 'chargeme',
}).error;

export const EMAIL_TAKEN = new EmailTakenError();
export const INVALID_CREDENTIALS = new InvalidCredentialsError();
export const UNAUTHENTICATED = new UnauthenticatedError();

/** Every request that changes data must be JSON, even one without a body (D-152). */
export const JSON_ONLY_NOTE = 'Requests must have `Content-Type: application/json` (D-152).';
