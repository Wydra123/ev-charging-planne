export const SESSION_COOKIE_NAME = 'ev_session';

export function readCookie(header: string | undefined, name: string): string | undefined {
  for (const pair of header?.split(';') ?? []) {
    const separator = pair.indexOf('=');
    if (separator !== -1 && pair.slice(0, separator).trim() === name) {
      const value = pair.slice(separator + 1).trim();
      return value === '' ? undefined : value;
    }
  }
  return undefined;
}

export function sessionCookie(token: string, expiresAt: Date, secure: boolean): string {
  return attributes(`${SESSION_COOKIE_NAME}=${token}`, expiresAt, secure);
}

export function clearedSessionCookie(secure: boolean): string {
  return attributes(`${SESSION_COOKIE_NAME}=`, new Date(0), secure);
}

function attributes(nameValue: string, expiresAt: Date, secure: boolean): string {
  return [
    nameValue,
    'Path=/',
    `Expires=${expiresAt.toUTCString()}`,
    'HttpOnly',
    'SameSite=Lax',
    ...(secure ? ['Secure'] : []),
  ].join('; ');
}
