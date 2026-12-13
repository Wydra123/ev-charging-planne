const DAY_MS = 24 * 60 * 60 * 1000;

function parts(value: string): [year: number, month: number, day: number] {
  const [year = 0, month = 1, day = 1] = value.split('-').map(Number);
  return [year, month, day];
}

function isoDay(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

export function addMonths(month: string, count: number): string {
  const [year, monthNumber] = parts(month);
  return isoDay(Date.UTC(year, monthNumber - 1 + count, 1)).slice(0, 7);
}

export function addDays(date: string, count: number): string {
  const [year, month, day] = parts(date);
  return isoDay(Date.UTC(year, month - 1, day) + count * DAY_MS);
}

export function monthGrid(month: string): (string | null)[] {
  const [year, monthNumber] = parts(month);
  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  const length = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const blanks = (first.getUTCDay() + 6) % 7;
  return [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`),
  ];
}
