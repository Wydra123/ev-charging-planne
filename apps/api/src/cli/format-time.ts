export function formatInstant(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

export function formatRange(startIso: string, endIso: string): string {
  return joinRange(
    `${startIso.slice(0, 10)} ${startIso.slice(11, 16)}`,
    `${endIso.slice(0, 10)} ${endIso.slice(11, 16)}`,
    'UTC',
  );
}

export function joinRange(start: string, end: string, zone: string): string {
  const [startDate, startTime] = start.split(' ');
  const [endDate, endTime] = end.split(' ');
  return startDate === endDate
    ? `${startDate} ${startTime}–${endTime} ${zone}`
    : `${start} – ${end} ${zone}`;
}
