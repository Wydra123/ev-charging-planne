import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { users } from '../database/schema';

export type UserRow = typeof users.$inferSelect;
export type NewUser = Pick<typeof users.$inferInsert, 'email' | 'firstName' | 'passwordHash'>;

/** Database access for accounts. */
@Injectable()
export class UsersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** @throws the `pg` unique violation (23505) when the e-mail is taken; the caller maps it. */
  async insert(user: NewUser): Promise<UserRow> {
    const [row] = await this.db.insert(users).values(user).returning();
    // INSERT … RETURNING of one row returns exactly one row or throws.
    if (!row) {
      throw new Error('INSERT … RETURNING returned no row.');
    }
    return row;
  }

  /** `email` must already be lowercase, as the schema makes it (D-150). */
  async findByEmail(email: string): Promise<UserRow | undefined> {
    const [row] = await this.db.select().from(users).where(eq(users.email, email));
    return row;
  }
}
