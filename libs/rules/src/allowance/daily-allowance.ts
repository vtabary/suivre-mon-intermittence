import { REQUIRED_HOURS, type Annexe } from '../eligibility/credited-hours.ts';
import {
  allowanceCeilingOn,
  allowanceFormulas,
  MINIMAL_ALLOWANCE,
  SALARY_DIVISOR,
} from '../parameters/allowance.ts';
import { hourlySmicOn } from '../parameters/smic.ts';

export interface AllowanceBasis {
  annexe: Annexe;
  /** Reference salary, in cents. */
  salaryCents: number;
  /** Hours of work and of absences. Teaching and trainings do not count. */
  hours: number;
  /** More than 507 when the reference period is lengthened. */
  requiredHours: number;
  /** Last day of the reference period. */
  periodEnd: string;
  /** First day of the rights. */
  start: string;
}

/** Amounts in cents. */
export interface DailyAllowance {
  /** Part A, from the salary. */
  salaryPart: number;
  /** What divides part A: an amount in cents. */
  salaryDivisor: number;
  /** Part B, from the hours. */
  hoursPart: number;
  /** Part C, the same for everyone in the annexe. */
  fixedPart: number;
  floor: number;
  ceiling: number;
  /** Sum of the parts, between the floor and the ceiling. */
  cents: number;
}

// The guide drops what is under a cent: 39.809 gives 39.80. The examples of the Unédic circular
// round it instead, which can add a cent to each part. The margin absorbs floating-point errors.
const truncate = (cents: number) => Math.floor(cents + 1e-6);

const share = (
  value: number,
  { limit, below, above }: Record<'limit' | 'below' | 'above', number>,
) => below * Math.min(value, limit) + above * Math.max(value - limit, 0);

/** Allowance before any deduction (France Travail guide, pages 10 and 11). */
export function dailyAllowance(basis: AllowanceBasis): DailyAllowance {
  const { annexe, salaryCents, hours, requiredHours, periodEnd, start } = basis;
  const formula = allowanceFormulas[annexe];
  const salaryDivisor =
    requiredHours === REQUIRED_HOURS ? SALARY_DIVISOR : requiredHours * hourlySmicOn(periodEnd);
  const salaryPart = truncate(
    (MINIMAL_ALLOWANCE * share(salaryCents, formula.salary)) / salaryDivisor,
  );
  const hoursPart = truncate((MINIMAL_ALLOWANCE * share(hours, formula.hours)) / requiredHours);
  const fixedPart = truncate(MINIMAL_ALLOWANCE * formula.fixed);
  const { floor } = formula;
  const ceiling = allowanceCeilingOn(start);
  const cents = Math.min(Math.max(salaryPart + hoursPart + fixedPart, floor), ceiling);
  return { salaryPart, salaryDivisor, hoursPart, fixedPart, floor, ceiling, cents };
}
