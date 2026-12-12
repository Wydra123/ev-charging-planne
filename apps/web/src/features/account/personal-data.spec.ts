import { describe, expect, it } from 'vitest';

import { KASIA } from '@/test/accounts';

import { PersonalDataSchema, personalDataChanges, personalDataOf } from './personal-data';

describe('personalDataOf', () => {
  it('shows a missing last name and phone as empty fields', () => {
    expect(personalDataOf({ ...KASIA, lastName: null, phone: null })).toEqual({
      firstName: 'Kasia',
      lastName: '',
      phone: '',
    });
  });
});

describe('PersonalDataSchema', () => {
  it('takes empty optional fields and trims the rest', () => {
    expect(PersonalDataSchema.parse({ firstName: ' Ola ', lastName: '  ', phone: '' })).toEqual({
      firstName: 'Ola',
      lastName: '',
      phone: '',
    });
  });

  it('rejects an empty first name and a phone with letters', () => {
    const result = PersonalDataSchema.safeParse({ firstName: ' ', lastName: '', phone: '+44 abc' });

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual(
      expect.arrayContaining(['firstName', 'phone']),
    );
  });
});

describe('personalDataChanges', () => {
  it('sends only the fields that changed', () => {
    expect(
      personalDataChanges(KASIA, {
        firstName: 'Kasia',
        lastName: 'Nowak',
        phone: '+44 7700 900123',
      }),
    ).toEqual({ lastName: 'Nowak' });
  });

  it('clears an emptied field with null', () => {
    expect(
      personalDataChanges(KASIA, { firstName: 'Kasia', lastName: 'Dąbrowska', phone: '' }),
    ).toEqual({
      phone: null,
    });
  });

  it('has nothing to send when the form matches the account', () => {
    expect(
      personalDataChanges(
        { ...KASIA, phone: null },
        { firstName: 'Kasia', lastName: 'Dąbrowska', phone: '' },
      ),
    ).toEqual({});
  });
});
