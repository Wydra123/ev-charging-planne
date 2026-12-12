/**
 * The shared demo account of the design (D-146). The seed creates it; visitors enter it with
 * `POST /api/auth/demo`, and its personal data cannot be changed.
 */
export const DEMO_ACCOUNT = {
  email: 'kasia.demo@example.com',
  firstName: 'Kasia',
  lastName: 'Dąbrowska',
  // From Ofcom's range for drama (07700 900xxx), so it rings nobody.
  phone: '+44 7700 900123',
} as const;

/** Fields of the demo account that `PATCH /api/me` refuses to change (D-146). */
export const DEMO_READ_ONLY_FIELDS = ['firstName', 'lastName', 'phone'] as const;

/**
 * A demo session lasts a day, not 30: every visit to the demo makes a new session, and they
 * should not pile up for a month (D-157).
 */
export const DEMO_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
