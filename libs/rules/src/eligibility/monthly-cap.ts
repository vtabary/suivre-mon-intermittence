import { DAILY_CACHET_HOURS, type Annexe } from './credited-hours.ts';
import { daysInPeriod, type Period } from './reference-period.ts';

/** Annexe 10. The hours of the month share this cap with the cachets, at 12 hours each. */
export const MONTHLY_CACHETS = 28;
/** Annexe 8. */
export const MONTHLY_HOURS = 208;
export const MONTHLY_HOURS_SEVERAL_EMPLOYERS = 250;

/**
 * Hours that a calendar month can bring at most.
 *
 * When the period only covers a part of the month, the cap is divided by 20.8 and multiplied by
 * the calendar days covered. From 21 days, this exceeds the cap of a whole month. In annexe 8,
 * Unédic does so itself (circular 2018-04, sheet 1, 2.1.2.1: 25 days give 250 hours instead of
 * 208). In annexe 10, the cap stays at 28 cachets, out of caution: no source states this limit.
 */
export function monthlyCap(
  annexe: Annexe,
  month: string,
  period: Period,
  employerCount: number,
): number {
  const { count, isWholeMonth } = daysInPeriod(month, period);
  // Multiplied by 10 to divide by an integer.
  const prorate = (cap: number) => (isWholeMonth ? cap : (cap * 10 * count) / 208);
  if (annexe === 10) {
    // The examples of Unédic do not all round the same way. The nearest cachet suits the latest
    // one: 13 cachets for 10 days.
    const cachets = Math.min(Math.round(prorate(MONTHLY_CACHETS)), MONTHLY_CACHETS);
    return cachets * DAILY_CACHET_HOURS;
  }
  return prorate(employerCount > 1 ? MONTHLY_HOURS_SEVERAL_EMPLOYERS : MONTHLY_HOURS);
}
