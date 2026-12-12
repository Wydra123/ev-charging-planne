/** Name of the cookie that carries the session token (D-143). */
export const SESSION_COOKIE_NAME = 'ev_session';

/**
 * The value of cookie `name` in a `Cookie` request header, or `undefined`. A small reader instead
 * of `cookie-parser`: the API reads exactly one cookie.
 */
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

/**
 * `Set-Cookie` for a new session. `HttpOnly` keeps it away from scripts, `SameSite=Lax` from
 * requests started by other sites; `Secure` is left out only for local http (D-152).
 */
export function sessionCookie(token: string, expiresAt: Date, secure: boolean): string {
  return attributes(`${SESSION_COOKIE_NAME}=${token}`, expiresAt, secure);
}

/** `Set-Cookie` that makes the browser drop the session cookie. */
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
