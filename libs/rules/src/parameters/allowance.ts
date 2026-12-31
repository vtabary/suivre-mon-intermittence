import type { Annexe } from '../eligibility/credited-hours.ts';
import { contributionCeilingOn } from './social-security-ceiling.ts';
import { hourlySmicOn } from './smic.ts';

/*
 * Allowance of annexes 8 and 10, all amounts in cents.
 *
 * Sources: France Travail guide, pages 10 to 12, Unédic circular 2018-04, sheet 1, 2.7, and
 * "Paramètres utiles" of Unédic, July 2026.
 */

/** "AJ minimale", since 1 July 2023. It is a term of the formula, not the lowest allowance. */
export const MINIMAL_ALLOWANCE = 3196;

export interface AllowanceFormula {
  /** Shares of the reference salary up to a limit, then beyond it. */
  salary: { limit: number; below: number; above: number };
  /** Shares of the hours up to a limit, then beyond it. */
  hours: { limit: number; below: number; above: number };
  /** Share of the minimal allowance that everyone gets. */
  fixed: number;
  /** Lowest allowance. */
  floor: number;
  /** Hours of a day of work, for the average daily wage. */
  dayHours: number;
}

export const allowanceFormulas: Record<Annexe, AllowanceFormula> = {
  8: {
    salary: { limit: 1_440_000, below: 0.42, above: 0.05 },
    hours: { limit: 720, below: 0.26, above: 0.08 },
    fixed: 0.4,
    floor: 3800,
    dayHours: 8,
  },
  10: {
    salary: { limit: 1_370_000, below: 0.36, above: 0.05 },
    hours: { limit: 690, below: 0.26, above: 0.08 },
    fixed: 0.7,
    floor: 4400,
    dayHours: 10,
  },
};

/** Divides the salary part, unless the reference period is lengthened. */
export const SALARY_DIVISOR = 500_000;

/**
 * Highest allowance: 34.4 % of the daily ceiling of the contributions. It gives the published
 * amounts: 174.80 € in 2024 and 181.18 € in 2026.
 */
export const allowanceCeilingOn = (date: string) =>
  Math.round((contributionCeilingOn(date) * 0.344) / 365);

/** Share of the average daily wage that pays for the supplementary pension. */
export const PENSION_RATE = 0.0093;

/** Part of the gross allowance on which the CSG, the CRDS and the local scheme are due. */
export const TAXED_SHARE = 0.9825;
export const CSG_RATES = { standard: 0.062, reduced: 0.038, exempt: 0 };
export const CRDS_RATE = 0.005;
/**
 * Unédic circular 2026-06, sheet 2, 7. The guide and the "Paramètres utiles" still give 1.50 %.
 */
export const LOCAL_SCHEME_RATE = 0.013;

/**
 * The CSG, the CRDS and the local scheme cannot bring the allowance under this amount: the daily
 * minimum wage, for 7 hours over 5 days out of 7, rounded up to the euro. No source states the
 * rounding, but it gives all the published amounts: 50 € in January 2018, 61 € in January 2026 and
 * 62 € in June 2026.
 */
export const exemptionThresholdOn = (date: string) =>
  Math.ceil((hourlySmicOn(date) * 5) / 100) * 100;
