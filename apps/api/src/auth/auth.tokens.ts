/**
 * Injection token: whether the session cookie gets `Secure`. True in production; false for local
 * http, where some browsers (Safari) drop `Secure` cookies (D-152).
 */
export const SESSION_COOKIE_SECURE = Symbol('SESSION_COOKIE_SECURE');
