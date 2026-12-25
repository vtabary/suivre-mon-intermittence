/** Civil dates are formatted as YYYY-MM-DD, so they compare as text. Months are YYYY-MM. */

const DAY_IN_MS = 24 * 60 * 60 * 1000;

// Dates are read as midnight UTC, where every day lasts 24 hours.
const write = (time: number) => new Date(time).toISOString().slice(0, 10);

export const addDays = (date: string, count: number) => write(Date.parse(date) + count * DAY_IN_MS);

/** Number of days from one date to another, both included. */
export const countDays = (first: string, last: string) =>
  (Date.parse(last) - Date.parse(first)) / DAY_IN_MS + 1;

export const monthOf = (date: string) => date.slice(0, 7);

export const firstDayOf = (month: string) => `${month}-01`;

export function lastDayOf(month: string): string {
  const first = new Date(firstDayOf(month));
  return write(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
}
