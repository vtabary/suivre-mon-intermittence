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

/** Days paid out of those available, once the wages of the same days are taken off. */
export function payableGeneralDays(
  available: number,
  dailyCents: number,
  wages: Wage[],
  first: string,
  last: string,
): number {
  const cents = wages
    .filter(({ date }) => date >= first && date <= last)
    .reduce((total, { grossCents }) => total + (grossCents ?? 0), 0);
  return Math.max(Math.round(available - (cents * GENERAL_WAGE_SHARE) / dailyCents), 0);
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
    const unpaidUntil = (limit: string) =>
      available - payableGeneralDays(available, dailyCents, later, first, limit);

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

/**
 * Days left at the end of a later day, once those paid in between are taken off, under the same
 * rules. The days that the wages postponed are still due.
 */
export function remainingGeneralDays(
  until: string,
  day: string,
  remainingDays: number,
  dailyCents: number,
  wages: Wage[],
): number {
  let left = remainingDays;
  let end = day;
  while (left > 0 && end < until) {
    const first = addDays(end, 1);
    const last = lastDayOf(monthOf(first));
    end = until < last ? until : last;
    const before = Number(first.slice(8)) - 1;
    // Only a whole month pays its 30 days when it has fewer.
    const reached =
      end === last ? GENERAL_MONTH_DAYS : Math.min(Number(end.slice(8)), GENERAL_MONTH_DAYS);
    left -= payableGeneralDays(Math.max(reached - before, 0), dailyCents, wages, first, end);
  }
  return Math.max(left, 0);
}

/** Earliest last day of the rights: the one without any work. */
export const generalRightsEnd = (day: string, remainingDays: number): string =>
  estimateGeneralEnd(day, remainingDays, 1, []).end;
