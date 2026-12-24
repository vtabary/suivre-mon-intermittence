import { z } from 'zod';

/** Calendar date without time or time zone, formatted as YYYY-MM-DD. */
export const civilDateSchema = z.iso.date();

export type CivilDate = z.infer<typeof civilDateSchema>;

/** Number of days from one date to another, both included. */
export const countDays = (first: CivilDate, last: CivilDate) =>
  // Both are read as midnight UTC, where every day lasts 24 hours.
  (Date.parse(last) - Date.parse(first)) / (24 * 60 * 60 * 1000) + 1;
