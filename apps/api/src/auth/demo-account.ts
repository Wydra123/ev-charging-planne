export const DEMO_ACCOUNT = {
  email: 'kasia.demo@example.com',
  firstName: 'Kasia',
  lastName: 'Dąbrowska',
  phone: '+44 7700 900123',
} as const;

export const DEMO_READ_ONLY_FIELDS = ['firstName', 'lastName', 'phone'] as const;

export const DEMO_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
