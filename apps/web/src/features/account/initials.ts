import type { Me } from '@ev/shared';

/** The avatar's letters: the first of the first name and, if there is one, of the last name. */
export function initials({ firstName, lastName }: Pick<Me, 'firstName' | 'lastName'>): string {
  return `${firstLetter(firstName)}${firstLetter(lastName)}`.toLocaleUpperCase();
}

// By code point, so a letter outside the basic plane is not cut in half.
function firstLetter(name: string | null): string {
  return Array.from(name?.trim() ?? '')[0] ?? '';
}
