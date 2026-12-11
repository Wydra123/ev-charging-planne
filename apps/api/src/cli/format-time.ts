/** `2026-12-09T13:40:00.000Z` → `2026-12-09 13:40 UTC`. The CLI shows instants in UTC, like the API. */
export function formatInstant(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

/** `2026-12-10 03:00–06:00 UTC`, or both dates when the range crosses midnight. */
export function formatRange(startIso: string, endIso: string): string {
  const startDate = startIso.slice(0, 10);
  const endDate = endIso.slice(0, 10);
  const start = startIso.slice(11, 16);
  const end = endIso.slice(11, 16);
  return startDate === endDate
    ? `${startDate} ${start}–${end} UTC`
    : `${startDate} ${start} – ${endDate} ${end} UTC`;
}
