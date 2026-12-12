import { Navigate, Outlet, useLocation } from 'react-router';

import { loginPath } from './next-path';
import { useMe } from './use-me';

/**
 * Pages that need an account (D-143): a guest goes to /login and comes back after signing in.
 * While the account is loading, or cannot be loaded, nothing is shown; the connection banner
 * explains a lost connection.
 */
export function RequireSession() {
  const { data: me } = useMe();
  const { pathname, search } = useLocation();

  if (me) {
    return <Outlet />;
  }
  if (me === null) {
    return <Navigate to={loginPath(`${pathname}${search}`)} replace />;
  }
  return null;
}
