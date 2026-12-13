export const UK_TIME_ZONE = 'Europe/London';

export function zoneName(instant: Date | string, timeZone: string): string | undefined {
  return new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'short' })
    .formatToParts(new Date(instant))
    .find((part) => part.type === 'timeZoneName')?.value;
}

export function ukZoneName(instant: Date | string): string | undefined {
  return zoneName(instant, UK_TIME_ZONE);
}

export function visitorTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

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
