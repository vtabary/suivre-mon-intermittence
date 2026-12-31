import { countDays } from '../civil-date.ts';
import type { Annexe } from '../eligibility/credited-hours.ts';
import type { Period } from '../eligibility/reference-period.ts';
import { allowanceFormulas } from '../parameters/allowance.ts';
import { dailySmicOn, monthlySmicOn } from '../parameters/smic.ts';
import {
  PAID_LEAVE,
  SALARY_WAITING_ALLOWANCE,
  SALARY_WAITING_MONTHS,
} from '../parameters/waiting.ts';
import type { ContractPay } from './reference-salary.ts';

/** What a contract pays, whatever its scheme. */
export interface PaidContract extends ContractPay {
  /** Null for teaching and for the general scheme. */
  annexe: Annexe | null;
  /** The hours are null for a cachet without hours of its own. */
  entries: (ContractPay['entries'][number] & { hours: number | null })[];
}

/** Days without allowance, taken month after month. */
export interface WaitingDays {
  total: number;
  /** Days of each month, the first one of the rights first. */
  months: number[];
}

export interface Waiting {
  /** Days of work in annexes 8 and 10. */
  workedDays: number;
  /** Because of the paid leave that the work gave. */
  paidLeave: WaitingDays;
  /** Gross amounts of the period, in cents, whatever the scheme. */
  wagesCents: number;
  /** Dates of the period whose gross amount is unknown. */
  missingCount: number;
  /** In cents. */
  averageDailyWage: number;
  /** In cents, on the last day of the reference period. */
  monthlySmic: number;
  dailySmic: number;
  /** Because of the salaries. */
  salary: WaitingDays;
}

// The margin absorbs floating-point errors.
const truncate = (value: number) => Math.floor(value + 1e-6);

/** Takes as many days each month until none is left. */
export function spreadDays(total: number, monthly: number): WaitingDays {
  const months: number[] = [];
  for (let left = total; left > 0; left -= monthly) months.push(Math.min(left, monthly));
  return { total, months };
}

export const paidLeaveMonthly = (total: number) =>
  total > PAID_LEAVE.limit ? PAID_LEAVE.monthlyAbove : PAID_LEAVE.monthlyBelow;

/** "Franchise congés payés" (France Travail guide, pages 13 and 14). */
export function paidLeaveWaiting(workedDays: number): WaitingDays {
  const earned = truncate((workedDays * PAID_LEAVE.earnedDays) / PAID_LEAVE.workedDays);
  const total = Math.min(earned, PAID_LEAVE.maxDays);
  return spreadDays(total, paidLeaveMonthly(total));
}

/** Number of civil months that a period touches. */
export function countMonths(start: string, end: string): number {
  const index = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
  return index(end) - index(start) + 1;
}

/** Spreads the "franchise salaires" over the civil months of the rights (guide, page 15). */
export const spreadSalaryWaiting = (total: number, monthCount: number): WaitingDays =>
  spreadDays(total, Math.ceil(total / Math.min(Math.max(monthCount, 1), SALARY_WAITING_MONTHS)));

/** Total of the "franchise salaires". All the amounts are in cents. */
export function salaryWaitingTotal(
  wages: number,
  averageDailyWage: number,
  monthlySmic: number,
  dailySmic: number,
): number {
  const days = (wages * averageDailyWage) / (monthlySmic * 3 * dailySmic);
  return Math.max(truncate(days - SALARY_WAITING_ALLOWANCE), 0);
}

/**
 * Days of work of a contract, which its certificate will tell. The hours typed on a date can cover
 * the following days: they are then counted as days of 8 hours, or of 10 in annexe 10.
 */
function workedDaysOf({ start, end, entries }: PaidContract, annexe: Annexe): number {
  const { dayHours } = allowanceFormulas[annexe];
  let days = 0;
  for (const sameDay of Map.groupBy(entries, ({ date }) => date).values()) {
    const hours = sameDay.reduce((total, entry) => total + (entry.hours ?? 0), 0);
    days += Math.max(truncate(hours / dayHours), 1);
  }
  return Math.min(days, countDays(start, end));
}

export interface WaitingBasis {
  contracts: PaidContract[];
  /** Reference period. */
  period: Period;
  /** Gross wage of a day of work, in cents. */
  averageDailyWage: number;
  /** First and last days of the rights. */
  start: string;
  end: string;
}

/**
 * Days without allowance of the rights that a period opens, besides the waiting period. Like for
 * the reference salary, the contracts of annexes 8 and 10 that go on after the period are left out.
 */
export function estimateWaiting(basis: WaitingBasis): Waiting {
  const { contracts, period, averageDailyWage, start, end } = basis;
  let workedDays = 0;
  let wagesCents = 0;
  let missingCount = 0;
  for (const contract of contracts) {
    const { annexe } = contract;
    if (annexe !== null && contract.end > period.end) continue;
    const entries = contract.entries.filter(
      ({ date }) => date >= period.start && date <= period.end,
    );
    if (entries.length === 0) continue;
    if (annexe !== null) {
      const from = contract.start > period.start ? contract.start : period.start;
      workedDays += workedDaysOf({ ...contract, start: from, entries }, annexe);
    }
    for (const { grossCents } of entries) {
      wagesCents += grossCents ?? 0;
      if (grossCents === null) missingCount += 1;
    }
  }
  const monthlySmic = monthlySmicOn(period.end);
  const dailySmic = dailySmicOn(period.end);
  const total = salaryWaitingTotal(wagesCents, averageDailyWage, monthlySmic, dailySmic);
  return {
    workedDays,
    paidLeave: paidLeaveWaiting(workedDays),
    wagesCents,
    missingCount,
    averageDailyWage,
    monthlySmic,
    dailySmic,
    salary: spreadSalaryWaiting(total, countMonths(start, end)),
  };
}
