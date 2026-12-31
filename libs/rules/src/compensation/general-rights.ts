import { addDays, firstDayOf, lastDayOf, monthOf } from '../civil-date.ts';
import { GENERAL_MONTH_DAYS, GENERAL_WAGE_SHARE } from '../parameters/option.ts';

/** Work done while the rights of the general scheme run, whatever its scheme. */
export interface Wage {
  date: string;
  /** Null while it is unknown: it then postpones nothing. */
  grossCents: number | null;
}

export interface GeneralEnd {
  /** Expected last day of the rights. */
  end: string;
  /** Days that the wages postponed. */
  unpaidDays: number;
  /** Dates until the end whose gross amount is unknown. */
  missingCount: number;
}

/**
 * Last day of rights of the general scheme, from the days left at the end of a given day (Unédic
 * circular 2025-03, sheet 7). Each month pays 30 days, less those that 70 % of its wages are worth.
 * The days that are not paid stay due, and postpone the end.
 *
 * The limit set by the former salary is left out, as it is not known: it can only postpone the end.
 */
export function estimateGeneralEnd(
  day: string,
  remainingDays: number,
  dailyCents: number,
  wages: Wage[],
): GeneralEnd {
  const later = wages.filter(({ date }) => date > day);
  const missingUntil = (end: string) =>
    later.filter(({ date, grossCents }) => grossCents === null && date <= end).length;
  let left = remainingDays;
  let unpaidDays = 0;
  let end = day;
  while (left > 0) {
    const first = addDays(end, 1);
    const month = monthOf(first);
    const last = lastDayOf(month);
    const before = Number(first.slice(8)) - 1;
    const available = Math.max(GENERAL_MONTH_DAYS - before, 0);
    const unpaidUntil = (limit: string) => {
      const cents = later
        .filter(({ date }) => date >= first && date <= limit)
        .reduce((total, { grossCents }) => total + (grossCents ?? 0), 0);
      const paid = Math.round(available - (cents * GENERAL_WAGE_SHARE) / dailyCents);
      return available - Math.max(paid, 0);
    };

    // The work that comes after the end of the rights does not postpone it.
    let unpaid = 0;
    while (unpaid + left <= available) {
      const candidate = addDays(firstDayOf(month), before + unpaid + left - 1);
      const reached = candidate < last ? candidate : last;
      const next = unpaidUntil(reached);
      if (next === unpaid) {
        return {
          end: reached,
          unpaidDays: unpaidDays + unpaid,
          missingCount: missingUntil(reached),
        };
      }
      unpaid = next;
    }
    unpaid = unpaidUntil(last);
    unpaidDays += unpaid;
    left -= available - unpaid;
    end = last;
  }
  return { end, unpaidDays, missingCount: missingUntil(end) };
}

/** Earliest last day of the rights: the one without any work. */
export const generalRightsEnd = (day: string, remainingDays: number): string =>
  estimateGeneralEnd(day, remainingDays, 1, []).end;
