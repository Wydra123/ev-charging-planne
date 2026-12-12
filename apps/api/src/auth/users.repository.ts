import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { users } from '../database/schema';

export type UserRow = typeof users.$inferSelect;
export type NewUser = Pick<typeof users.$inferInsert, 'email' | 'firstName' | 'passwordHash'>;
/** What a user may change in their account (D-147); never the e-mail, role or password. */
export type UserChanges = Partial<
  Pick<typeof users.$inferInsert, 'firstName' | 'lastName' | 'phone' | 'theme' | 'colorMode'>
>;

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

  /** Changes the given fields of an account; `undefined` when there is no such account. */
  async update(id: string, changes: UserChanges): Promise<UserRow | undefined> {
    const [row] = await this.db.update(users).set(changes).where(eq(users.id, id)).returning();
    return row;
  }

  /** `email` must already be lowercase, as the schema makes it (D-150). */
  async findByEmail(email: string): Promise<UserRow | undefined> {
    const [row] = await this.db.select().from(users).where(eq(users.email, email));
    return row;
  }
}
