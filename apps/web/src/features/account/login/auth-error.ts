import { ApiError, isConnectionError } from '@/lib/api/errors';

type AuthErrorKey =
  | 'login.errors.invalidCredentials'
  | 'login.errors.accountBlocked'
  | 'login.errors.emailTaken'
  | 'login.errors.demoUnavailable'
  | 'login.errors.connection'
  | 'login.errors.generic';

export function authErrorKey(error: unknown): AuthErrorKey {
  if (isConnectionError(error)) {
    return 'login.errors.connection';
  }
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'INVALID_CREDENTIALS':
        return 'login.errors.invalidCredentials';
      case 'ACCOUNT_BLOCKED':
        return 'login.errors.accountBlocked';
      case 'EMAIL_TAKEN':
        return 'login.errors.emailTaken';
      case 'NOT_FOUND':
        return 'login.errors.demoUnavailable';
    }
  }
  return 'login.errors.generic';
}
