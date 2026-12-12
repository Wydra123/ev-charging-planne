/** `2026-12-09T13:40:00.000Z` → `2026-12-09 13:40 UTC`. The CLI shows instants in UTC, like the API. */
export function formatInstant(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

/** `2026-12-10 03:00–06:00 UTC`, or both dates when the range crosses midnight. */
export function formatRange(startIso: string, endIso: string): string {
  return joinRange(
    `${startIso.slice(0, 10)} ${startIso.slice(11, 16)}`,
    `${endIso.slice(0, 10)} ${endIso.slice(11, 16)}`,
    'UTC',
  );
}

/**
 * Joins two `YYYY-MM-DD HH:mm` times of one zone into a range, writing the date once when both
 * fall on the same day.
 */
export function joinRange(start: string, end: string, zone: string): string {
  const [startDate, startTime] = start.split(' ');
  const [endDate, endTime] = end.split(' ');
  return startDate === endDate
    ? `${startDate} ${startTime}–${endTime} ${zone}`
    : `${start} – ${end} ${zone}`;
}
