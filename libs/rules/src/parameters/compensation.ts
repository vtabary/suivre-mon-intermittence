import type { Annexe } from '../eligibility/credited-hours.ts';
import { yearlyCeilingOn } from './social-security-ceiling.ts';

/*
 * Allowance paid for a month with some work.
 *
 * Sources: France Travail guide, pages 16 and 17, and Unédic circular 2018-04, sheet 1, 2.9.
 */

export interface WorkRule {
  /** Hours of a day of work. */
  dayHours: number;
  /** Days of work from which nothing is paid for the month. */
  maxDays: number;
  /** Days without allowance for each day of work. */
  coefficient: number;
}

export const workRules: Record<Annexe, WorkRule> = {
  8: { dayHours: 8, maxDays: 26, coefficient: 1.4 },
  10: { dayHours: 10, maxDays: 27, coefficient: 1.3 },
};

/** Share of the monthly ceiling of the social security that wages and allowance cannot exceed. */
export const INCOME_CEILING_SHARE = 1.18;

/** Highest total of the gross wages and of the gross allowance of a month, in cents. */
export const incomeCeilingOn = (date: string) =>
  Math.round((yearlyCeilingOn(date) * INCOME_CEILING_SHARE) / 12);
