import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, isNull, lte } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { sessions, users } from '../database/schema';
import type { UserRow } from './users.repository';

/** Database access for sessions; only hashes of tokens are stored (D-143). */
@Injectable()
export class SessionsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async insert(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await this.db.insert(sessions).values({ userId, tokenHash, expiresAt });
  }

  /**
   * The user of a session that has not expired at `now`, in one query. A blocked account has none:
   * blocking deletes its sessions, and this catches a sign-in that raced the block (D-221).
   */
  async findUser(tokenHash: string, now: Date): Promise<UserRow | undefined> {
    const [row] = await this.db
      .select({ user: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(
          eq(sessions.tokenHash, tokenHash),
          gt(sessions.expiresAt, now),
          isNull(users.blockedAt),
        ),
      );
    return row?.user;
  }

  async delete(tokenHash: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }

  /** Drops the user's expired sessions, so the table does not grow with every login. */
  async deleteExpired(userId: string, now: Date): Promise<void> {
    await this.db
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), lte(sessions.expiresAt, now)));
  }
}
