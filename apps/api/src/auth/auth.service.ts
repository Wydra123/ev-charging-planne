import { randomUUID } from 'node:crypto';

import type { LoginRequest, Me, RegisterRequest, UpdateMeRequest } from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { ActivityLog } from '../activity/activity-log';
import { Clock } from '../common/clock';
import { PG_UNIQUE_VIOLATION, pgErrorCode } from '../database/pg-error';
import {
  AccountBlockedError,
  DemoAccountMissingError,
  DemoAccountReadOnlyError,
  EmailTakenError,
  InvalidCredentialsError,
  UnauthenticatedError,
} from './auth.errors';
import { DEMO_ACCOUNT, DEMO_READ_ONLY_FIELDS, DEMO_SESSION_TTL_MS } from './demo-account';
import { hashPassword, verifyPassword } from './password';
import { createSessionToken, hashSessionToken } from './session-token';
import { SessionsRepository } from './sessions.repository';
import { type UserRow, UsersRepository } from './users.repository';

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface NewSession {
  token: string;
  expiresAt: Date;
}

export interface SignedIn {
  user: Me;
  session: NewSession;
}

@Injectable()
export class AuthService {
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly users: UsersRepository,
    private readonly sessions: SessionsRepository,
    private readonly clock: Clock,
    private readonly activity: ActivityLog,
  ) {}

  async register(request: RegisterRequest): Promise<SignedIn> {
    const passwordHash = await hashPassword(request.password);
    let user: UserRow;
    try {
      user = await this.users.insert({
        email: request.email,
        firstName: request.firstName,
        passwordHash,
      });
    } catch (error) {
      if (pgErrorCode(error) === PG_UNIQUE_VIOLATION) {
        await this.activity.record({
          source: 'AUTH',
          action: 'auth.register',
          ok: false,
          actor: request.email,
        });
        throw new EmailTakenError();
      }
      throw error;
    }
    await this.activity.record({ source: 'AUTH', action: 'auth.register', actor: user.email });
    return { user: toMe(user), session: await this.createSession(user.id) };
  }

  async login(request: LoginRequest): Promise<SignedIn> {
    const user = await this.users.findByEmail(request.email);
    const refuse = async () => {
      await this.activity.record({
        source: 'AUTH',
        action: 'auth.login',
        ok: false,
        actor: request.email,
      });
      return new InvalidCredentialsError();
    };
    if (!user) {
      this.dummyHash ??= hashPassword(randomUUID());
      await verifyPassword(request.password, await this.dummyHash);
      throw await refuse();
    }
    if (!(await verifyPassword(request.password, user.passwordHash))) {
      throw await refuse();
    }
    if (user.blockedAt) {
      await this.activity.record({
        source: 'AUTH',
        action: 'auth.login',
        ok: false,
        actor: user.email,
        details: { reason: 'blocked' },
      });
      throw new AccountBlockedError();
    }
    await this.sessions.deleteExpired(user.id, this.clock.now());
    await this.activity.record({ source: 'AUTH', action: 'auth.login', actor: user.email });
    return { user: toMe(user), session: await this.createSession(user.id) };
  }

  async demoLogin(): Promise<SignedIn> {
    const user = await this.users.findByEmail(DEMO_ACCOUNT.email);
    if (!user?.isDemo) {
      throw new DemoAccountMissingError();
    }
    if (user.blockedAt) {
      await this.activity.record({
        source: 'AUTH',
        action: 'auth.demo',
        ok: false,
        actor: user.email,
        details: { reason: 'blocked' },
      });
      throw new AccountBlockedError();
    }
    await this.sessions.deleteExpired(user.id, this.clock.now());
    await this.activity.record({ source: 'AUTH', action: 'auth.demo', actor: user.email });
    return { user: toMe(user), session: await this.createSession(user.id, DEMO_SESSION_TTL_MS) };
  }

  async logout(token: string | undefined): Promise<void> {
    if (token) {
      await this.sessions.delete(hashSessionToken(token));
    }
  }

  async updateMe(me: Me, changes: UpdateMeRequest): Promise<Me> {
    if (me.isDemo) {
      const locked = DEMO_READ_ONLY_FIELDS.filter((field) => changes[field] !== undefined);
      if (locked.length > 0) {
        throw new DemoAccountReadOnlyError(locked);
      }
    }
    const user = await this.users.update(me.id, changes);
    if (!user) {
      throw new UnauthenticatedError();
    }
    return toMe(user);
  }

  async authenticate(token: string | undefined): Promise<Me> {
    const user = await this.findSignedIn(token);
    if (!user) {
      throw new UnauthenticatedError();
    }
    return user;
  }

  async findSignedIn(token: string | undefined): Promise<Me | undefined> {
    const user = token && (await this.sessions.findUser(hashSessionToken(token), this.clock.now()));
    return user ? toMe(user) : undefined;
  }

  private async createSession(userId: string, ttlMs = SESSION_TTL_MS): Promise<NewSession> {
    const token = createSessionToken();
    const expiresAt = new Date(this.clock.now().getTime() + ttlMs);
    await this.sessions.insert(userId, hashSessionToken(token), expiresAt);
    return { token, expiresAt };
  }
}

function toMe(user: UserRow): Me {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    role: user.role,
    theme: user.theme,
    colorMode: user.colorMode,
    isDemo: user.isDemo,
    remindLeadMin: user.remindLeadMin,
  };
}
