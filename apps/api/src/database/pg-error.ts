/** SQLSTATE of an exclusion constraint violation, e.g. `reservations_no_overlap` (D-22). */
export const PG_EXCLUSION_VIOLATION = '23P01';

/** SQLSTATE of a unique constraint violation, e.g. `users_email_unique` (D-151). */
export const PG_UNIQUE_VIOLATION = '23505';

/**
 * SQLSTATE of a failed query, e.g. {@link PG_EXCLUSION_VIOLATION}. Drizzle wraps the `pg` error,
 * so the code is looked up along the `cause` chain.
 */
export function pgErrorCode(error: unknown): string | undefined {
  for (let current = error; current instanceof Error; current = current.cause) {
    if ('code' in current && typeof current.code === 'string') {
      return current.code;
    }
  }
  return undefined;
}
