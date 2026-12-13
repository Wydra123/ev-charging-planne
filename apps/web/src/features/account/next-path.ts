export const AFTER_SIGN_IN = '/reservations/new';

const SAME_SITE = 'https://app.invalid';

export function safeNextPath(next: string | null): string {
  if (!next?.startsWith('/')) {
    return AFTER_SIGN_IN;
  }
  const url = new URL(next, SAME_SITE);
  if (url.origin !== SAME_SITE || url.pathname === '/login') {
    return AFTER_SIGN_IN;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

export function loginPath(path: string): string {
  return `/login?next=${encodeURIComponent(path)}`;
}
