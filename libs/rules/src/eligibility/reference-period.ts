import { addDays, countDays, firstDayOf, lastDayOf } from '../civil-date.ts';

/** Days over which the hours are searched, both included. */
export interface Period {
  start: string;
  end: string;
  /** Days in between that do not belong to the period, which starts earlier because of them. */
  neutralizedDays?: ReadonlySet<string>;
}

export const REFERENCE_PERIOD_DAYS = 365;

/**
 * Period that ends with a contract, whose last day is included. It always lasts 365 days, even
 * when it contains a 29 February, without counting the days given as neutralized. It is shorter
 * when it reaches the earliest day allowed.
 */
export const referencePeriod = (
  contractEnd: string,
  neutralizedDays: ReadonlySet<string> = new Set(),
  earliest?: string,
): Period =>
  lengthen(
    { start: addDays(contractEnd, 1), end: contractEnd, neutralizedDays },
    REFERENCE_PERIOD_DAYS,
    earliest,
  );

/** Makes a period start earlier, under the same conditions. */
export function lengthen(period: Period, days: number, earliest = ''): Period {
  let { start } = period;
  for (let count = 0; count < days && start > earliest;) {
    start = addDays(start, -1);
    if (!period.neutralizedDays?.has(start)) count += 1;
  }
  return { ...period, start };
}

/** Days of a month that belong to the period. */
export function daysInPeriod(month: string, { start, end, neutralizedDays = new Set() }: Period) {
  const first = firstDayOf(month);
  const last = lastDayOf(month);
  const from = start > first ? start : first;
  const to = end < last ? end : last;
  const neutralized = [...neutralizedDays].filter((day) => day >= from && day <= to).length;
  return {
    count: Math.max(countDays(from, to), 0) - neutralized,
    isWholeMonth: start <= first && end >= last && neutralized === 0,
  };
}
