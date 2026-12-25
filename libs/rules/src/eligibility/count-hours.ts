import { monthOf } from '../civil-date.ts';
import { creditedHours, type Annexe, type Cachet } from './credited-hours.ts';
import { monthlyCap } from './monthly-cap.ts';
import type { Period } from './reference-period.ts';

/** Work done under a contract, in annexe 8 or 10. */
export type Work = Cachet & {
  /** First day, when the hours cover several of them. All the hours count on that day. */
  date: string;
  /** Last day of the contract. */
  contractEnd: string;
  employerId: string;
};

export interface MonthHours {
  /** Formatted as YYYY-MM. */
  month: string;
  /** Before the cap. */
  workedHours: number;
  cap: number;
  /** What is left once the cap is applied. */
  hours: number;
}

export interface HoursCount {
  /** Hours that count towards the required ones. */
  hours: number;
  /** Months with work, the earliest first. */
  months: MonthHours[];
  /** Hours of each annexe on its own, each under its own cap. */
  hoursByAnnexe: Record<Annexe, number>;
  /**
   * Annexe with the most hours, which applies to all the work. Null when both have as many: the
   * rules do not settle this case, and `hours` is then the lowest of the two results.
   */
  annexe: Annexe | null;
}

/** Removes the errors of floating-point sums. Hours have up to two decimals. */
const roundHours = (hours: number) => Math.round(hours * 100) / 100;

const sum = (values: number[]) => roundHours(values.reduce((total, value) => total + value, 0));

/** Applies the monthly caps of an annexe to all the work given, whatever its own annexe. */
function capMonths(works: Work[], period: Period, annexe: Annexe): MonthHours[] {
  return [...Map.groupBy(works, ({ date }) => monthOf(date))]
    .map(([month, monthWorks]) => {
      const employerCount = new Set(monthWorks.map(({ employerId }) => employerId)).size;
      const workedHours = sum(monthWorks.map(creditedHours));
      const cap = roundHours(monthlyCap(annexe, month, period, employerCount));
      return { month, workedHours, cap, hours: Math.min(workedHours, cap) };
    })
    .sort((a, b) => a.month.localeCompare(b.month));
}

const totalOf = (months: MonthHours[]) => sum(months.map(({ hours }) => hours));

/**
 * Counts the hours of a period, from the work of annexes 8 and 10.
 *
 * The work of a contract that goes on after the period is left out: it is not lost yet.
 */
export function countHours(works: Work[], period: Period): HoursCount {
  const counted = works.filter(
    ({ date, contractEnd }) =>
      date >= period.start && date <= period.end && contractEnd <= period.end,
  );
  const hoursOf = (annexe: Annexe) =>
    totalOf(
      capMonths(
        counted.filter((work) => work.annexe === annexe),
        period,
        annexe,
      ),
    );
  const hoursByAnnexe = { 8: hoursOf(8), 10: hoursOf(10) };
  const difference = hoursByAnnexe[10] - hoursByAnnexe[8];
  const annexe = difference === 0 ? null : difference > 0 ? 10 : 8;

  // Once the annexe is known, all the work is considered as part of it (Unédic circular 2018-04,
  // sheet 1, 2.3.1), so its caps apply to the hours of both.
  const candidates: Annexe[] = annexe === null ? [8, 10] : [annexe];
  const results = candidates.map((one) => {
    const months = capMonths(counted, period, one);
    return { months, hours: totalOf(months) };
  });
  const lowest = results.reduce((a, b) => (b.hours < a.hours ? b : a));
  return { ...lowest, hoursByAnnexe, annexe };
}
