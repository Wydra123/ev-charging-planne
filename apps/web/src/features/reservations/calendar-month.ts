const DAY_MS = 24 * 60 * 60 * 1000;

function parts(value: string): [year: number, month: number, day: number] {
  const [year = 0, month = 1, day = 1] = value.split('-').map(Number);
  return [year, month, day];
}

/** A day as `YYYY-MM-DD`, from a UTC timestamp. */
function isoDay(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

/** The month `YYYY-MM` of a day `YYYY-MM-DD`. */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** The month `count` months after `month` (`YYYY-MM`); a negative count goes back. */
export function addMonths(month: string, count: number): string {
  const [year, monthNumber] = parts(month);
  return isoDay(Date.UTC(year, monthNumber - 1 + count, 1)).slice(0, 7);
}

/** The day `count` days after `date` (`YYYY-MM-DD`). */
export function addDays(date: string, count: number): string {
  const [year, month, day] = parts(date);
  return isoDay(Date.UTC(year, month - 1, day) + count * DAY_MS);
}

/**
 * A month as a page of a calendar whose weeks start on Monday: `null` for each empty place before
 * the 1st, then every day of the month, `YYYY-MM-DD`. Calendar days, so no time zone is involved.
 */
export function monthGrid(month: string): (string | null)[] {
  const [year, monthNumber] = parts(month);
  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  const length = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  // getUTCDay counts from Sunday; the calendar's week starts on Monday.
  const blanks = (first.getUTCDay() + 6) % 7;
  return [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`),
  ];
}
