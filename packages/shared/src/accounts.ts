import { z } from 'zod';

/**
 * E-mail is the login (D-143). It is trimmed and lowercased, so `Anna@Example.com` and
 * `anna@example.com` are the same account.
 */
export const EmailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const PASSWORD_MIN_LENGTH = 8;
/** scrypt hashes any length, but there is no reason to let a request make it hash megabytes. */
export const PASSWORD_MAX_LENGTH = 128;

/**
 * Character rules for a new password (D-150). The web app shows them as a checklist and
 * translates them by `id`; the schema reports each broken rule as its own issue.
 */
export const PASSWORD_RULES = [
  { id: 'uppercase', pattern: /\p{Lu}/u, message: 'must contain an uppercase letter' },
  { id: 'digit', pattern: /\p{Nd}/u, message: 'must contain a digit' },
  // Anything but a letter, a digit or whitespace: `!`, `#`, `_`, `€`…
  { id: 'special', pattern: /[^\p{L}\p{N}\s]/u, message: 'must contain a special character' },
] as const;

/** A password set at registration: 8–128 characters and every rule of {@link PASSWORD_RULES}. */
export const PasswordSchema = PASSWORD_RULES.reduce(
  (schema, rule) => schema.regex(rule.pattern, rule.message),
  z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
);

/** First or last name as shown in the account; surrounding spaces are dropped. */
export const PersonNameSchema = z.string().trim().min(1).max(50);

/** Phone number, optional in the account; the same loose pattern as the design (`+44 7700 900123`). */
export const PhoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/, 'must be a phone number');

/** Colour themes of `docs/design/tokens.css` (D-147). */
export const THEMES = ['classic', 'sakura', 'paris'] as const;
export const ThemeSchema = z.enum(THEMES);
export type Theme = z.infer<typeof ThemeSchema>;

/** Light, dark, or following the operating system (D-147). */
export const COLOR_MODES = ['light', 'dark', 'system'] as const;
export const ColorModeSchema = z.enum(COLOR_MODES);
export type ColorMode = z.infer<typeof ColorModeSchema>;

/** What a visitor without an account sees, and what a new account starts with (D-147). */
export const DEFAULT_THEME: Theme = 'classic';
export const DEFAULT_COLOR_MODE: ColorMode = 'system';

/** How long before the start a reminder e-mail goes out, in minutes: the choices of the account. */
export const REMIND_LEADS_MIN = [30, 60, 120, 1440] as const;
export const RemindLeadSchema = z.literal(REMIND_LEADS_MIN);
export type RemindLead = z.infer<typeof RemindLeadSchema>;
/** What a new account starts with: reminders on, an hour before the start. */
export const DEFAULT_REMIND_LEAD_MIN: RemindLead = 60;

/** `ADMIN` is granted by hand in the database (D-148). */
export const USER_ROLES = ['USER', 'ADMIN'] as const;
export const UserRoleSchema = z.enum(USER_ROLES);
export type UserRole = z.infer<typeof UserRoleSchema>;

/** Body of `POST /api/auth/register`: the fields of the sign-up form; the rest is set in the account. */
export const RegisterRequestSchema = z.object({
  firstName: PersonNameSchema,
  email: EmailSchema,
  password: PasswordSchema,
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

/**
 * Body of `POST /api/auth/login`. The password is only required to be there: its rules belong to
 * registration, and a wrong one is answered with `INVALID_CREDENTIALS`, not with the rules.
 */
export const LoginRequestSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

/** The signed-in user, from `GET /api/me`. */
export const MeSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  firstName: z.string(),
  lastName: z.string().nullable(),
  phone: z.string().nullable(),
  role: UserRoleSchema,
  theme: ThemeSchema,
  colorMode: ColorModeSchema,
  /** The shared demo account: its personal data is read-only (D-146). */
  isDemo: z.boolean(),
  /** Minutes before the start that reminder e-mails go out; `null` when turned off (D-190). */
  remindLeadMin: RemindLeadSchema.nullable(),
});
export type Me = z.infer<typeof MeSchema>;

/**
 * Body of `PATCH /api/me`: only the fields to change, at least one. `null` clears the last name or
 * the phone. Unknown fields are rejected, so an attempt to change the e-mail is a 400, not ignored.
 */
export const UpdateMeRequestSchema = z
  .strictObject({
    firstName: PersonNameSchema,
    lastName: PersonNameSchema.nullable(),
    phone: PhoneSchema.nullable(),
    theme: ThemeSchema,
    colorMode: ColorModeSchema,
  })
  .partial()
  .refine((update) => Object.keys(update).length > 0, {
    message: 'nothing to update',
    // Only when the fields are otherwise fine: `{ email }` is an unknown field, not an empty update.
    when: (payload) => payload.issues.length === 0,
  });
export type UpdateMeRequest = z.infer<typeof UpdateMeRequestSchema>;

/**
 * Body of `PATCH /api/me/notifications`: the reminder lead, or `null` to turn reminders off. A new
 * lead moves the reminders of upcoming reservations that have not gone out yet (D-193).
 */
export const UpdateNotificationsRequestSchema = z.strictObject({
  remindLeadMin: RemindLeadSchema.nullable(),
});
export type UpdateNotificationsRequest = z.infer<typeof UpdateNotificationsRequestSchema>;
