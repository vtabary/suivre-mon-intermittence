import { ABSENCE_DAY_HOURS } from '../eligibility/absences.ts';
import { roundHours } from '../eligibility/count-hours.ts';
import type { Annexe } from '../eligibility/credited-hours.ts';
import { qualifiedAbsences, type Career, type Progress } from '../eligibility/rights.ts';
import { LAST_KNOWN_YEAR } from '../parameters/social-security-ceiling.ts';
import { dailyAllowance, type DailyAllowance } from './daily-allowance.ts';
import {
  deductions,
  pensionContribution,
  type Deductions,
  type Taxpayer,
} from './net-allowance.ts';
import { referenceSalary, type ContractPay, type ReferenceSalary } from './reference-salary.ts';

export interface AllowanceEstimate {
  annexe: Annexe;
  /** Both annexes have as many hours: the one that counts the fewest is used. */
  isTied: boolean;
  salary: ReferenceSalary;
  /** Hours of work and of absences, without teaching nor trainings. */
  hours: number;
  requiredHours: number;
  daily: DailyAllowance;
  /** Contribution to the supplementary pension, in cents. */
  pension: number;
  /** Gross allowance once the pension contribution is deducted, in cents. */
  grossCents: number;
  deductions: Deductions;
  /** The rights start after the last year whose parameters are known. */
  isProjected: boolean;
}

/**
 * Daily allowance of the next rights, from the search of the hours: planned dates count too.
 * Returns null when no contract can open rights.
 */
export function estimateAllowance(
  { examination, search }: Pick<Progress, 'examination' | 'search'>,
  career: Career,
  pay: ContractPay[],
  taxpayer: Taxpayer,
): AllowanceEstimate | null {
  if (!search) return null;
  const { period, requiredHours, count } = search;
  const annexe = count.capAnnexe;
  const absences = qualifiedAbsences(career, examination);
  const salary = referenceSalary(pay, absences, career.contracts, period);
  const hours = roundHours(count.workHours + count.absences.hours);
  const daily = dailyAllowance({
    annexe,
    salaryCents: salary.cents,
    hours,
    requiredHours,
    periodEnd: period.end,
    start: examination,
  });
  // Work accidents and sicknesses during a contract do not count here (guide, page 12).
  const pensionHours = count.workHours + salary.absenceDays * ABSENCE_DAY_HOURS;
  const pension = pensionContribution(daily.cents, annexe, salary.cents, pensionHours);
  const grossCents = daily.cents - pension;
  return {
    annexe,
    isTied: count.annexe === null,
    salary,
    hours,
    requiredHours,
    daily,
    pension,
    grossCents,
    deductions: deductions(grossCents, taxpayer, examination),
    isProjected: Number(examination.slice(0, 4)) > LAST_KNOWN_YEAR,
  };
}
