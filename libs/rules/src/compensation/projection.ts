import { deductions, type Taxpayer } from '../allowance/net-allowance.ts';
import {
  countMonths,
  paidLeaveMonthly,
  spreadDays,
  spreadSalaryWaiting,
  type PaidContract,
} from '../allowance/waiting.ts';
import { addDays, countDays, firstDayOf, lastDayOf, monthOf } from '../civil-date.ts';
import type { Absence } from '../eligibility/absences.ts';
import { DAILY_CACHET_HOURS, type Annexe } from '../eligibility/credited-hours.ts';
import { incomeCeilingOn } from '../parameters/compensation.ts';
import { LAST_KNOWN_YEAR } from '../parameters/social-security-ceiling.ts';
import { WAITING_PERIOD_DAYS } from '../parameters/waiting.ts';
import { monthBenefit, type MonthBenefit } from './monthly-benefit.ts';

/** Rights that run, as notified. */
export interface RunningRights {
  annexe: Annexe;
  /** First and last days. */
  start: string;
  end: string;
  /** Gross daily allowance, in cents. */
  dailyCents: number;
  /** Total days withheld because of the paid leave and of the salaries. */
  paidLeaveDays: number;
  salaryDays: number;
}

/** Days withheld at the start of the rights: what a month takes, or what is left to take. */
export interface WithheldDays {
  waitingPeriod: number;
  paidLeave: number;
  salary: number;
}

export interface ProjectedMonth extends MonthBenefit {
  /** Formatted as YYYY-MM. */
  month: string;
  /** Days that belong to the rights. */
  days: number;
  /** Those that the social security compensates instead. */
  absenceDays: number;
  hours: number;
  wagesCents: number;
  /** Dates whose gross amount is unknown, which count for nothing. */
  missingCount: number;
  ceilingCents: number;
  withheld: WithheldDays;
  paidDays: number;
  /** What is paid, before then after the social deductions, in cents. */
  grossCents: number;
  netCents: number;
}

export interface Projection {
  months: ProjectedMonth[];
  /** Days that could not be withheld by the end: their allowance is claimed back. */
  left: WithheldDays;
  /** The rights end after the last year whose parameters are known. */
  isProjected: boolean;
}

/** Days of a range during which the social security compensates an absence. */
function countAbsentDays(absences: Absence[], start: string, end: string): number {
  let count = 0;
  for (let day = start; day <= end; day = addDays(day, 1))
    if (absences.some((absence) => absence.start <= day && absence.end >= day)) count += 1;
  return count;
}

/** Work of a range, whatever its scheme. The hours of an entry all belong to its date. */
function sumUpWork(contracts: PaidContract[], start: string, end: string) {
  const entries = contracts
    .flatMap((contract) => contract.entries)
    .filter(({ date }) => date >= start && date <= end);
  return {
    hours: entries.reduce((total, { hours }) => total + (hours ?? DAILY_CACHET_HOURS), 0),
    wagesCents: entries.reduce((total, { grossCents }) => total + (grossCents ?? 0), 0),
    missingCount: entries.filter(({ grossCents }) => grossCents === null).length,
  };
}

/**
 * Takes the days withheld from those that a month can pay, in the order of the guide (page 17). What
 * a month cannot take is left to the next ones. The spreading starts with the first month that has
 * days to pay once the waiting period is over (Unédic circular 2018-04, sheet 1, example 24).
 */
function createWithholding({ paidLeaveDays, salaryDays, start, end }: RunningRights) {
  const paidLeave = spreadDays(paidLeaveDays, paidLeaveMonthly(paidLeaveDays)).months;
  const salary = spreadSalaryWaiting(salaryDays, countMonths(start, end)).months;
  const left = { waitingPeriod: WAITING_PERIOD_DAYS, paidLeave: paidLeaveDays, salary: salaryDays };
  const due = { paidLeave: 0, salary: 0 };
  let index = 0;
  const withhold = (payableDays: number): WithheldDays => {
    const waitingPeriod = Math.min(left.waitingPeriod, payableDays);
    left.waitingPeriod -= waitingPeriod;
    let days = payableDays - waitingPeriod;
    const taken = { waitingPeriod, paidLeave: 0, salary: 0 };
    if (index === 0 && days === 0) return taken;
    const take = (kind: 'paidLeave' | 'salary', wanted: number) => {
      const count = Math.min(wanted, days);
      days -= count;
      left[kind] -= count;
      taken[kind] += count;
      return wanted - count;
    };
    const missed = {
      paidLeave: take('paidLeave', paidLeave[index] ?? 0),
      salary: take('salary', salary[index] ?? 0),
    };
    // Then what the months before could not take.
    due.paidLeave = take('paidLeave', due.paidLeave) + missed.paidLeave;
    due.salary = take('salary', due.salary) + missed.salary;
    index += 1;
    return taken;
  };
  return { left, withhold };
}

/** Estimates what each month of the rights pays, from the work done and planned. */
export function projectBenefits(
  rights: RunningRights,
  contracts: PaidContract[],
  absences: Absence[],
  taxpayer: Taxpayer,
): Projection {
  const { annexe, start, end, dailyCents } = rights;
  const { left, withhold } = createWithholding(rights);
  const months: ProjectedMonth[] = [];
  for (let first = start; first <= end;) {
    const month = monthOf(first);
    const last = lastDayOf(month) < end ? lastDayOf(month) : end;
    const days = countDays(first, last);
    const absenceDays = countAbsentDays(absences, first, last);
    const work = sumUpWork(contracts, first, last);
    const ceilingCents = incomeCeilingOn(firstDayOf(month));
    const benefit = monthBenefit({
      annexe,
      days: days - absenceDays,
      hours: work.hours,
      wagesCents: work.wagesCents,
      dailyCents,
      ceilingCents,
    });
    const withheld = withhold(benefit.payableDays);
    const paidDays =
      benefit.payableDays - withheld.waitingPeriod - withheld.paidLeave - withheld.salary;
    const grossCents = Math.min(paidDays * dailyCents, benefit.payableCents);
    // The deductions are due on each day.
    const { netCents } = deductions(dailyCents, taxpayer, first);
    months.push({
      ...benefit,
      ...work,
      month,
      days,
      absenceDays,
      ceilingCents,
      withheld,
      paidDays,
      grossCents,
      netCents: Math.round((grossCents * netCents) / dailyCents),
    });
    first = addDays(last, 1);
  }
  return { months, left, isProjected: Number(end.slice(0, 4)) > LAST_KNOWN_YEAR };
}
