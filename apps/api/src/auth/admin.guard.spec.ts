import type { Me } from '@ev/shared';
import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { AdminGuard } from './admin.guard';
import { AdminOnlyError } from './auth.errors';

const ANNA: Me = {
  id: '3b0f6a8e-2c1d-4e5f-9a7b-1c2d3e4f5a99',
  email: 'anna.admin@example.com',
  firstName: 'Anna',
  lastName: 'Kowalczyk',
  phone: null,
  role: 'ADMIN',
  theme: 'classic',
  colorMode: 'system',
  isDemo: false,
  remindLeadMin: 60,
};

/** A request that the session guard has (or has not) attached `user` to. */
function contextWith(user: Me | undefined): ExecutionContext {
  const context: Pick<ExecutionContext, 'switchToHttp'> = {
    switchToHttp: () => ({
      getRequest: <T>() => ({ user }) as T,
      getResponse: <T>() => ({}) as T,
      getNext: <T>() => ({}) as T,
    }),
  };
  return context as ExecutionContext;
}

describe('AdminGuard', () => {
  const guard = new AdminGuard();

  it('lets an admin through', () => {
    expect(guard.canActivate(contextWith(ANNA))).toBe(true);
  });

  it('refuses a signed-in user without the role with 403', () => {
    expect(() => guard.canActivate(contextWith({ ...ANNA, role: 'USER' }))).toThrow(AdminOnlyError);
  });

  it('refuses a request without a user, should it run without the session guard', () => {
    expect(() => guard.canActivate(contextWith(undefined))).toThrow(AdminOnlyError);
  });
});
