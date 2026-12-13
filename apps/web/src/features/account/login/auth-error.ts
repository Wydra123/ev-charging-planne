import { ApiError, isConnectionError } from '@/lib/api/errors';

type AuthErrorKey =
  | 'login.errors.invalidCredentials'
  | 'login.errors.accountBlocked'
  | 'login.errors.emailTaken'
  | 'login.errors.demoUnavailable'
  | 'login.errors.connection'
  | 'login.errors.generic';

/**
 * The message for a failed sign-in, sign-up or demo entry, chosen by the API's code (D-31). A
 * lost connection is said here: a form's failure does not raise the connection banner (D-163).
 */
export function authErrorKey(error: unknown): AuthErrorKey {
  if (isConnectionError(error)) {
    return 'login.errors.connection';
  }
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'INVALID_CREDENTIALS':
        return 'login.errors.invalidCredentials';
      // Sign-in and the demo entry, for an account an admin has blocked (D-221).
      case 'ACCOUNT_BLOCKED':
        return 'login.errors.accountBlocked';
      case 'EMAIL_TAKEN':
        return 'login.errors.emailTaken';
      // Only the demo entry answers 404: the seed has not created the demo account (D-157).
      case 'NOT_FOUND':
        return 'login.errors.demoUnavailable';
    }
  }
  return 'login.errors.generic';
}
