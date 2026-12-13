import type { Me } from '@ev/shared';

export function initials({ firstName, lastName }: Pick<Me, 'firstName' | 'lastName'>): string {
  return `${firstLetter(firstName)}${firstLetter(lastName)}`.toLocaleUpperCase();
}

function firstLetter(name: string | null): string {
  return Array.from(name?.trim() ?? '')[0] ?? '';
}
