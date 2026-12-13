import { z } from 'zod';

export const EmailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const PASSWORD_RULES = [
  { id: 'uppercase', pattern: /\p{Lu}/u, message: 'must contain an uppercase letter' },
  { id: 'digit', pattern: /\p{Nd}/u, message: 'must contain a digit' },
  { id: 'special', pattern: /[^\p{L}\p{N}\s]/u, message: 'must contain a special character' },
] as const;

export const PasswordSchema = PASSWORD_RULES.reduce(
  (schema, rule) => schema.regex(rule.pattern, rule.message),
  z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
);

export const PersonNameSchema = z.string().trim().min(1).max(50);

export const PhoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/, 'must be a phone number');

export const THEMES = ['classic', 'sakura', 'paris'] as const;
export const ThemeSchema = z.enum(THEMES);
export type Theme = z.infer<typeof ThemeSchema>;

export const COLOR_MODES = ['light', 'dark', 'system'] as const;
export const ColorModeSchema = z.enum(COLOR_MODES);
export type ColorMode = z.infer<typeof ColorModeSchema>;

export const DEFAULT_THEME: Theme = 'classic';
export const DEFAULT_COLOR_MODE: ColorMode = 'system';

export const REMIND_LEADS_MIN = [30, 60, 120, 1440] as const;
export const RemindLeadSchema = z.literal(REMIND_LEADS_MIN);
export type RemindLead = z.infer<typeof RemindLeadSchema>;
export const DEFAULT_REMIND_LEAD_MIN: RemindLead = 60;

export const USER_ROLES = ['USER', 'ADMIN'] as const;
export const UserRoleSchema = z.enum(USER_ROLES);

export const RegisterRequestSchema = z.object({
  firstName: PersonNameSchema,
  email: EmailSchema,
  password: PasswordSchema,
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const MeSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  firstName: z.string(),
  lastName: z.string().nullable(),
  phone: z.string().nullable(),
  role: UserRoleSchema,
  theme: ThemeSchema,
  colorMode: ColorModeSchema,
  isDemo: z.boolean(),
  remindLeadMin: RemindLeadSchema.nullable(),
});
export type Me = z.infer<typeof MeSchema>;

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
    when: (payload) => payload.issues.length === 0,
  });
export type UpdateMeRequest = z.infer<typeof UpdateMeRequestSchema>;

export const UpdateNotificationsRequestSchema = z.strictObject({
  remindLeadMin: RemindLeadSchema.nullable(),
});
export type UpdateNotificationsRequest = z.infer<typeof UpdateNotificationsRequestSchema>;
