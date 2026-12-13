// Bodies and errors shown as examples in the OpenAPI document (ApiErrorResponse renders the
// errors like the API does).
import type { LoginRequest, RegisterRequest, UpdateMeRequest } from '@ev/shared';

import {
  AccountBlockedError,
  DemoAccountMissingError,
  DemoAccountReadOnlyError,
  EmailTakenError,
  InvalidCredentialsError,
  UnauthenticatedError,
} from './auth.errors';
import { RegisterRequestDto, UpdateMeRequestDto } from './auth.dto';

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

/** The "Personal data" form of the account page, saved with one button. */
export const PERSONAL_DATA_EXAMPLE: UpdateMeRequest = {
  firstName: 'Kasia',
  lastName: 'Dąbrowska',
  phone: '+44 7700 900123',
};

/** A choice under "Personalisation", saved as soon as it is made. */
export const APPEARANCE_EXAMPLE: UpdateMeRequest = { theme: 'sakura', colorMode: 'dark' };

/** The e-mail is the login and cannot be changed (D-143), so the field is unknown here. */
export const EMAIL_CHANGE = UpdateMeRequestDto.schema.safeParse({
  email: 'kasia.new@example.com',
}).error;

export const DEMO_READ_ONLY = new DemoAccountReadOnlyError(['firstName']);
export const DEMO_ACCOUNT_MISSING = new DemoAccountMissingError();

export const EMAIL_TAKEN = new EmailTakenError();
export const INVALID_CREDENTIALS = new InvalidCredentialsError();
export const ACCOUNT_BLOCKED = new AccountBlockedError();
export const UNAUTHENTICATED = new UnauthenticatedError();

/** Every request that changes data must be JSON, even one without a body (D-152). */
export const JSON_ONLY_NOTE = 'Requests must have `Content-Type: application/json` (D-152).';
