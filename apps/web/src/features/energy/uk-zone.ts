export const UK_TIME_ZONE = 'Europe/London';

/**
 * A time zone's short name at an instant, as UK timetables write it: GMT or BST for the UK, CET
 * for Warsaw, GMT-5 for New York. Always in English, whatever the language of the interface.
 */
export function zoneName(instant: Date | string, timeZone: string): string | undefined {
  return new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'short' })
    .formatToParts(new Date(instant))
    .find((part) => part.type === 'timeZoneName')?.value;
}

/** The UK's own name for its time at an instant: GMT in winter, BST in summer. */
export function ukZoneName(instant: Date | string): string | undefined {
  return zoneName(instant, UK_TIME_ZONE);
}

/** The time zone of the visitor's device, the one dates are shown in unless told otherwise. */
export function visitorTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * Whether a clock in `timeZone` shows a different date or time than a UK clock at any of the
 * instants (D-32): then a page adds the UK time to the visitor's. Compared by the clock, not by the
 * zone's name, so Lisbon or UTC in winter count as UK time.
 */
export function differsFromUk(instants: readonly (Date | string)[], timeZone: string): boolean {
  const clock = (zone: string) =>
    new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  const visitor = clock(timeZone);
  const uk = clock(UK_TIME_ZONE);
  return instants.some((instant) => {
    const date = new Date(instant);
    return visitor.format(date) !== uk.format(date);
  });
}
