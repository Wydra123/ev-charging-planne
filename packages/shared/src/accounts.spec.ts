import { describe, expect, it } from 'vitest';

import {
  LoginRequestSchema,
  type Me,
  MeSchema,
  UpdateNotificationsRequestSchema,
  PasswordSchema,
  PhoneSchema,
  RegisterRequestSchema,
  UpdateMeRequestSchema,
} from './accounts';

const VALID_PASSWORD = 'Charge#2026';

/** The issues for `password`, in order: our rule messages, Zod's own checks by code. */
const passwordIssues = (password: string) => {
  const result = PasswordSchema.safeParse(password);
  return result.success
    ? []
    : result.error.issues.map((issue) =>
        issue.code === 'invalid_format' ? issue.message : issue.code,
      );
};

describe('PasswordSchema', () => {
  it.each([VALID_PASSWORD, 'Zażółć!1', 'Aa1_aaaa', 'A1 b€cdef'])('accepts %j', (password) => {
    expect(PasswordSchema.safeParse(password).success).toBe(true);
  });

  it('accepts 8 characters and rejects 7', () => {
    expect(PasswordSchema.safeParse('Abcde#1x').success).toBe(true);
    expect(PasswordSchema.safeParse('Abcd#1x').success).toBe(false);
  });

  it('rejects more than 128 characters', () => {
    expect(PasswordSchema.safeParse(`A#1${'a'.repeat(125)}`).success).toBe(true);
    expect(PasswordSchema.safeParse(`A#1${'a'.repeat(126)}`).success).toBe(false);
  });

  it.each([
    ['charge#2026', 'must contain an uppercase letter'],
    ['Charge#abcd', 'must contain a digit'],
    ['Charge2026', 'must contain a special character'],
  ])('rejects %j: %s', (password, message) => {
    expect(passwordIssues(password)).toEqual([message]);
  });

  it('does not count a space as a special character', () => {
    expect(passwordIssues('Charge 2026')).toEqual(['must contain a special character']);
  });

  it('reports every broken rule at once, so the form can show them all', () => {
    expect(passwordIssues('short')).toEqual([
      'too_small',
      'must contain an uppercase letter',
      'must contain a digit',
      'must contain a special character',
    ]);
  });
});

describe('RegisterRequestSchema', () => {
  it('trims the name and normalises the e-mail', () => {
    expect(
      RegisterRequestSchema.parse({
        firstName: '  Kasia ',
        email: '  Kasia.Dabrowska@Example.COM ',
        password: VALID_PASSWORD,
      }),
    ).toEqual({
      firstName: 'Kasia',
      email: 'kasia.dabrowska@example.com',
      password: VALID_PASSWORD,
    });
  });

  it.each([
    ['an invalid e-mail', { firstName: 'Kasia', email: 'kasia@', password: VALID_PASSWORD }],
    ['an empty name', { firstName: '   ', email: 'k@example.com', password: VALID_PASSWORD }],
    ['a weak password', { firstName: 'Kasia', email: 'k@example.com', password: 'password' }],
  ])('rejects %s', (_case, body) => {
    expect(RegisterRequestSchema.safeParse(body).success).toBe(false);
  });
});

describe('LoginRequestSchema', () => {
  // Rules apply to new passwords; a wrong one is INVALID_CREDENTIALS from the API, not a 400.
  it('accepts a password that would not pass the registration rules', () => {
    expect(LoginRequestSchema.safeParse({ email: 'k@example.com', password: 'x' }).success).toBe(
      true,
    );
  });

  it('rejects an empty password', () => {
    expect(LoginRequestSchema.safeParse({ email: 'k@example.com', password: '' }).success).toBe(
      false,
    );
  });
});

describe('PhoneSchema', () => {
  it.each(['+44 7700 900123', '020 7946 0958', '(0161) 496-0000'])('accepts %j', (phone) => {
    expect(PhoneSchema.safeParse(phone).success).toBe(true);
  });

  it.each(['12345', 'call me', '+44 7700 900123 ext 5'])('rejects %j', (phone) => {
    expect(PhoneSchema.safeParse(phone).success).toBe(false);
  });
});

describe('UpdateMeRequestSchema', () => {
  it('accepts a single field', () => {
    expect(UpdateMeRequestSchema.parse({ theme: 'sakura' })).toEqual({ theme: 'sakura' });
  });

  it('clears the last name and the phone with null', () => {
    expect(UpdateMeRequestSchema.parse({ lastName: null, phone: null })).toEqual({
      lastName: null,
      phone: null,
    });
  });

  it('rejects an empty update', () => {
    expect(UpdateMeRequestSchema.safeParse({}).error?.issues).toMatchObject([
      { message: 'nothing to update' },
    ]);
  });

  it('reports only the unknown field when the e-mail is all that is sent', () => {
    expect(UpdateMeRequestSchema.safeParse({ email: 'new@example.com' }).error?.issues).toEqual([
      expect.objectContaining({ code: 'unrecognized_keys', keys: ['email'] }),
    ]);
  });

  // The e-mail is the login and cannot be changed (D-143); silently ignoring it would hide that.
  it('rejects a change of the e-mail', () => {
    expect(
      UpdateMeRequestSchema.safeParse({ firstName: 'Kasia', email: 'new@example.com' }).success,
    ).toBe(false);
  });

  it('rejects a first name of null', () => {
    expect(UpdateMeRequestSchema.safeParse({ firstName: null }).success).toBe(false);
  });
});

describe('MeSchema', () => {
  const me: Me = {
    id: '6f1e2d3c-4b5a-4c6d-8e7f-9a0b1c2d3e4f',
    email: 'kasia@example.com',
    firstName: 'Kasia',
    lastName: null,
    phone: null,
    role: 'USER',
    theme: 'classic',
    colorMode: 'system',
    isDemo: false,
    remindLeadMin: 60,
  };

  it('accepts the signed-in user', () => {
    expect(MeSchema.parse(me)).toEqual(me);
  });

  it('rejects an unknown theme', () => {
    expect(MeSchema.safeParse({ ...me, theme: 'neon' }).success).toBe(false);
  });

  it('accepts reminders turned off, but no lead outside the choices', () => {
    expect(MeSchema.parse({ ...me, remindLeadMin: null }).remindLeadMin).toBeNull();
    expect(MeSchema.safeParse({ ...me, remindLeadMin: 45 }).success).toBe(false);
  });
});

describe('UpdateNotificationsRequestSchema', () => {
  it.each([30, 60, 120, 1440, null])('accepts a lead of %s', (remindLeadMin) => {
    expect(UpdateNotificationsRequestSchema.parse({ remindLeadMin })).toEqual({ remindLeadMin });
  });

  it.each([
    ['another lead', { remindLeadMin: 45 }],
    ['no lead', {}],
    ['an unknown field', { remindLeadMin: 60, email: 'x@example.com' }],
  ])('rejects %s', (_case, body) => {
    expect(UpdateNotificationsRequestSchema.safeParse(body).success).toBe(false);
  });
});
