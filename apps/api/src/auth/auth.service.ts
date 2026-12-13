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

/** A session lasts 30 days from sign-in and is not extended by use (D-152). */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** A new session: the token goes into the cookie and nowhere else. */
export interface NewSession {
  token: string;
  expiresAt: Date;
}

export interface SignedIn {
  user: Me;
  session: NewSession;
}

/**
 * Accounts and sessions (D-143). Knows nothing about HTTP: the controller turns the token into a
 * cookie, and the CLI will keep it in its config file (D-145).
 */
@Injectable()
export class AuthService {
  /**
   * Checked against when the e-mail is unknown, so a login takes as long as with a wrong password
   * and the response time does not reveal which e-mails have accounts (D-152). Made on first need:
   * hashing at startup would slow down every CLI command, also those that never sign in.
   */
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly users: UsersRepository,
    private readonly sessions: SessionsRepository,
    private readonly clock: Clock,
    private readonly activity: ActivityLog,
  ) {}

  /**
   * Creates an account and signs it in.
   *
   * @throws EmailTakenError (409) when the e-mail has an account, also for concurrent sign-ups.
   */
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

  /**
   * @throws InvalidCredentialsError (401) for an unknown e-mail or a wrong password alike.
   * @throws AccountBlockedError (403) for the right password of an account an admin has blocked.
   */
  async login(request: LoginRequest): Promise<SignedIn> {
    const user = await this.users.findByEmail(request.email);
    // Failed sign-ins go to the activity log with the e-mail tried, as the admin panel shows them.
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

  /**
   * Signs in to the shared demo account without a password (D-146). The session lasts a day, and
   * the expired demo sessions are removed on the way, since every visit makes one (D-157).
   *
   * @throws DemoAccountMissingError (404) until the seed has created the account; an ordinary
   *   account that happens to have the demo e-mail does not count.
   * @throws AccountBlockedError (403) while an admin has blocked the demo account.
   */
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

  /** Ends the session of `token`; without one, or for an unknown one, there is nothing to do. */
  async logout(token: string | undefined): Promise<void> {
    if (token) {
      await this.sessions.delete(hashSessionToken(token));
    }
  }

  /**
   * Changes the account settings of `me` (D-147); fields left out stay as they are. On the demo
   * account only the theme and the colour mode can change (D-146).
   *
   * @throws DemoAccountReadOnlyError (403) for the demo account's personal data; nothing changes.
   * @throws UnauthenticatedError (401) when the account was deleted meanwhile, taking its
   *   sessions with it.
   */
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

  /** @throws UnauthenticatedError (401) without a token, or for an unknown or expired one. */
  async authenticate(token: string | undefined): Promise<Me> {
    const user = await this.findSignedIn(token);
    if (!user) {
      throw new UnauthenticatedError();
    }
    return user;
  }

  /**
   * The user of a valid session, or `undefined` without a token, for an unknown or expired one, or
   * for an account blocked meanwhile (D-221).
   */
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

/** The account as the API shows it: never the password hash. */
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
