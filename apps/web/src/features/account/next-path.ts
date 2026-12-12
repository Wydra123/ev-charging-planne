/** Where signing in leads when no page asked for it: the design's next step, a reservation. */
export const AFTER_SIGN_IN = '/reservations/new';

// Any origin works: it only tells a path of this app from an address of another site.
const SAME_SITE = 'https://app.invalid';

/**
 * The page to go back to after signing in, from `?next=`. Only a page of this app: an address
 * such as `//evil.example` or `/\evil.example` would send a freshly signed-in visitor to another
 * site, so the URL parser (not a prefix check) decides, as the browser would.
 */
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

/** The sign-in screen, which comes back to `path` afterwards. */
export function loginPath(path: string): string {
  return `/login?next=${encodeURIComponent(path)}`;
}
