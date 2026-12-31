import type { Annexe } from '../eligibility/credited-hours.ts';
import {
  allowanceFormulas,
  CRDS_RATE,
  CSG_RATES,
  exemptionThresholdOn,
  LOCAL_SCHEME_RATE,
  MINIMAL_ALLOWANCE,
  PENSION_RATE,
  TAXED_SHARE,
} from '../parameters/allowance.ts';

/** What the deductions depend on. */
export interface Taxpayer {
  csgRate: keyof typeof CSG_RATES;
  /** Belongs to the local health insurance scheme of Alsace-Moselle. */
  alsaceMoselle: boolean;
}

/** Gross wage of a day of work, in cents. */
export const averageDailyWage = (salaryCents: number, hours: number, annexe: Annexe) =>
  hours === 0 ? 0 : Math.round((salaryCents * allowanceFormulas[annexe].dayHours) / hours);

/**
 * Contribution to the supplementary pension, in cents, for a daily allowance. It cannot bring it
 * under the minimal allowance (Unédic circular 2018-04, sheet 1, 2.7.3).
 */
export function pensionContribution(allowance: number, dailyWage: number): number {
  return Math.min(Math.round(dailyWage * PENSION_RATE), Math.max(allowance - MINIMAL_ALLOWANCE, 0));
}

/** Amounts in cents. */
export interface Deductions {
  csg: number;
  crds: number;
  localScheme: number;
  /** Amount under which they cannot bring the allowance. */
  threshold: number;
  /** What is paid, before the income tax. */
  netCents: number;
}

/**
 * Social deductions from a gross allowance, whose pension contribution is already deducted. They
 * apply one after the other, down to the threshold (Unédic circular 2026-06, sheet 2, 7).
 */
export function deductions(
  grossCents: number,
  { csgRate, alsaceMoselle }: Taxpayer,
  date: string,
): Deductions {
  const threshold = exemptionThresholdOn(date);
  const basis = Math.round(grossCents * TAXED_SHARE);
  let netCents = grossCents;
  const deduct = (rate: number) => {
    const amount = Math.min(Math.round(basis * rate), Math.max(netCents - threshold, 0));
    netCents -= amount;
    return amount;
  };
  // Whoever is exempt from the CSG is exempt from the two others too.
  const isTaxed = csgRate !== 'exempt';
  const csg = deduct(CSG_RATES[csgRate]);
  const crds = deduct(isTaxed ? CRDS_RATE : 0);
  const localScheme = deduct(isTaxed && alsaceMoselle ? LOCAL_SCHEME_RATE : 0);
  return { csg, crds, localScheme, threshold, netCents };
}
