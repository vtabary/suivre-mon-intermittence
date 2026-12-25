import { addDays, countDays, firstDayOf, lastDayOf } from '../civil-date.ts';

/** Days over which the hours are searched, both included. */
export interface Period {
  start: string;
  end: string;
}

export const REFERENCE_PERIOD_DAYS = 365;

/**
 * Period that ends with a contract, whose last day is included. It always lasts 365 days, even
 * when it contains a 29 February.
 */
export const referencePeriod = (contractEnd: string): Period => ({
  start: addDays(contractEnd, 1 - REFERENCE_PERIOD_DAYS),
  end: contractEnd,
});

/** Days of a month that belong to the period. */
export function daysInPeriod(month: string, { start, end }: Period) {
  const first = firstDayOf(month);
  const last = lastDayOf(month);
  const count = countDays(start > first ? start : first, end < last ? end : last);
  return { count: Math.max(count, 0), isWholeMonth: start <= first && end >= last };
}
