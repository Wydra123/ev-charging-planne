import { type Me, PersonNameSchema, PhoneSchema, type UpdateMeRequest } from '@ev/shared';
import { z } from 'zod';

/**
 * The „Dane osobowe” form: the fields of `PATCH /api/me` (D-150), with the optional ones as
 * text that may be left empty, which clears them.
 */
export const PersonalDataSchema = z.object({
  firstName: PersonNameSchema,
  lastName: z.union([z.string().trim().length(0), PersonNameSchema]),
  phone: z.union([z.string().trim().length(0), PhoneSchema]),
});
export type PersonalData = z.output<typeof PersonalDataSchema>;

/** The account's data as the form shows it: a missing last name or phone is an empty field. */
export function personalDataOf(me: Me): z.input<typeof PersonalDataSchema> {
  return { firstName: me.firstName, lastName: me.lastName ?? '', phone: me.phone ?? '' };
}

/**
 * Only what differs from the account, for `PATCH /api/me` (D-156); an emptied field is `null`.
 * Empty when nothing changed (e.g. only spaces were added).
 */
export function personalDataChanges(me: Me, data: PersonalData): UpdateMeRequest {
  const changes: UpdateMeRequest = {};
  const lastName = data.lastName === '' ? null : data.lastName;
  const phone = data.phone === '' ? null : data.phone;
  if (data.firstName !== me.firstName) {
    changes.firstName = data.firstName;
  }
  if (lastName !== me.lastName) {
    changes.lastName = lastName;
  }
  if (phone !== me.phone) {
    changes.phone = phone;
  }
  return changes;
}
