import { type Me, PersonNameSchema, PhoneSchema, type UpdateMeRequest } from '@ev/shared';
import { z } from 'zod';

export const PersonalDataSchema = z.object({
  firstName: PersonNameSchema,
  lastName: z.union([z.string().trim().length(0), PersonNameSchema]),
  phone: z.union([z.string().trim().length(0), PhoneSchema]),
});
export type PersonalData = z.output<typeof PersonalDataSchema>;

export function personalDataOf(me: Me): z.input<typeof PersonalDataSchema> {
  return { firstName: me.firstName, lastName: me.lastName ?? '', phone: me.phone ?? '' };
}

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
