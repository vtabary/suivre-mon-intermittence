import { firstDayOf, lastDayOf, monthOf } from '../civil-date.ts';
import { ABSENCE_DAY_HOURS, creditedDays, type Absence } from './absences.ts';
import { creditedHours, REQUIRED_HOURS, type Annexe, type Cachet } from './credited-hours.ts';
import {
  teachingCap,
  teachingHours,
  trainingCap,
  trainingHours,
  type Teaching,
  type Training,
} from './learning.ts';
import { monthlyCap } from './monthly-cap.ts';
import type { Period } from './reference-period.ts';

/** Work done under a contract, in annexe 8 or 10. */
export type Work = Cachet & {
  /** First day, when the hours cover several of them. All the hours count on that day. */
  date: string;
  /** Last day of the contract. */
  contractEnd: string;
  employerId: string;
  /** The contract is not signed yet. The hours count all the same. */
  isPending?: boolean;
};

/** What counts besides the work of annexes 8 and 10. */
export interface OtherHours {
  teaching?: Teaching[];
  trainings?: Training[];
  absences?: Absence[];
  /** Raises the cap of the teaching hours from the age of 50. */
  birthDate?: string | null;
}

export interface CappedHours {
  /** Before the cap. */
  declaredHours: number;
  cap: number;
  /** What is left once the cap is applied. */
  hours: number;
}

export interface MonthHours {
  /** Formatted as YYYY-MM. */
  month: string;
  /** Before the cap. */
  workedHours: number;
  cap: number;
  /** Cap of the month if the period covered all of it. */
  wholeMonthCap: number;
  /** What is left once the cap is applied. */
  hours: number;
}

export interface HoursCount {
  /** Hours that count towards the required ones. */
  hours: number;
  /** Part of them that comes from the work of annexes 8 and 10. */
  workHours: number;
  teaching: CappedHours;
  /** Its cap is what the teaching hours leave of the one that they share. */
  training: CappedHours;
  absences: { days: number; hours: number };
  /** Months with work, the earliest first. */
  months: MonthHours[];
  /** Annexe whose monthly caps were applied. */
  capAnnexe: Annexe;
  /** Hours of work of each annexe on its own, each under its own cap. */
  hoursByAnnexe: Record<Annexe, number>;
  /**
   * Annexe with the most hours of work, which applies to all the work. Null when both have as many: the
   * rules do not settle this case, and `hours` is then the lowest of the two results.
   */
  annexe: Annexe | null;
}

/** Removes the errors of floating-point sums. Hours have up to two decimals. */
export const roundHours = (hours: number) => Math.round(hours * 100) / 100;

const sum = (values: number[]) => roundHours(values.reduce((total, value) => total + value, 0));

function applyCap(declared: number, cap: number): CappedHours {
  const declaredHours = roundHours(declared);
  return { declaredHours, cap, hours: Math.min(declaredHours, cap) };
}

/** Applies the monthly caps of an annexe to all the work given, whatever its own annexe. */
function capMonths(works: Work[], period: Period, annexe: Annexe): MonthHours[] {
  return [...Map.groupBy(works, ({ date }) => monthOf(date))]
    .map(([month, monthWorks]) => {
      const employerCount = new Set(monthWorks.map(({ employerId }) => employerId)).size;
      const workedHours = sum(monthWorks.map(creditedHours));
      const cap = roundHours(monthlyCap(annexe, month, period, employerCount));
      const wholeMonth = { start: firstDayOf(month), end: lastDayOf(month) };
      const wholeMonthCap = monthlyCap(annexe, month, wholeMonth, employerCount);
      return { month, workedHours, cap, wholeMonthCap, hours: Math.min(workedHours, cap) };
    })
    .sort((a, b) => a.month.localeCompare(b.month));
}

const totalOf = (months: MonthHours[]) => sum(months.map(({ hours }) => hours));

/**
 * Counts the hours of a period: the work of annexes 8 and 10, under its monthly caps, then the
 * teaching, the trainings and the absences, which these caps do not limit.
 *
 * The work of a contract that goes on after the period is left out: it is not lost yet. The cap of
 * the trainings depends on the hours required over the period.
 */
export function countHours(
  works: Work[],
  period: Period,
  { teaching = [], trainings = [], absences = [], birthDate = null }: OtherHours = {},
  requiredHours = REQUIRED_HOURS,
): HoursCount {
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
  const days = [...creditedDays(absences)].filter(
    (day) => day >= period.start && day <= period.end,
  ).length;
  const absenceHours = days * ABSENCE_DAY_HOURS;
  const results = candidates.map((one) => {
    const months = capMonths(counted, period, one);
    const workHours = totalOf(months);
    const taught = applyCap(teachingHours(teaching, period, one), teachingCap(birthDate, period));
    const training = applyCap(
      trainingHours(trainings, period),
      roundHours(trainingCap(requiredHours) - taught.hours),
    );
    return {
      hours: sum([workHours, taught.hours, training.hours, absenceHours]),
      workHours,
      teaching: taught,
      training,
      absences: { days, hours: absenceHours },
      months,
      capAnnexe: one,
    };
  });
  const lowest = results.reduce((a, b) => (b.hours < a.hours ? b : a));
  return { ...lowest, hoursByAnnexe, annexe };
}
