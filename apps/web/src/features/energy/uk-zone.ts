/**
 * The UK's own name for its time at an instant: GMT in winter, BST in summer. Always the English
 * abbreviation, the one UK timetables use, whatever the language of the interface.
 */
export function ukZoneName(instant: Date | string): string | undefined {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', timeZoneName: 'short' })
    .formatToParts(new Date(instant))
    .find((part) => part.type === 'timeZoneName')?.value;
}
