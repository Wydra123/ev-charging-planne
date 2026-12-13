import { Navigate, Outlet, useLocation } from 'react-router';

import { loginPath } from './next-path';
import { useMe } from './use-me';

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
