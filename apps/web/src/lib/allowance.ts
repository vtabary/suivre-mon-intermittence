import {
  REQUIRED_HOURS,
  type AllowanceEstimate,
  type PaidContract,
  type ReferenceSalary,
} from '@smi/rules';
import type { Contract } from '@smi/schemas';
import { formatCents } from '@/lib/number';
import { plural } from '@/lib/payments';

/** Over the home page. */
export const allowanceDetailPath = '/allocation';

/**
 * Gives the rules what the contracts pay. Those of annexes 8 and 10 count for the allowance, and all
 * of them for the days without allowance.
 */
export const toPaid = (contracts: Contract[]): PaidContract[] =>
  contracts.map(({ annexe, startDate, endDate, entries }) => ({
    annexe: annexe === '8' ? 8 : annexe === '10' ? 10 : null,
    start: startDate,
    end: endDate,
    entries: entries.map(({ date, grossCents, hours }) => ({ date, grossCents, hours })),
  }));

/** Without any gross amount, the result would only be the floor. */
export const hasSalary = ({ entryCount, missingCount }: ReferenceSalary) =>
  missingCount < entryCount;

/** Warns about the dates that count for nothing. Undefined when there is none. */
export function describeMissing({ missingCount }: ReferenceSalary): string | undefined {
  if (missingCount === 0) return undefined;
  const dates = plural(missingCount, 'date n’a', 'dates n’ont');
  return `${dates} pas de brut et ${missingCount > 1 ? 'comptent' : 'compte'} pour 0 € : l’allocation est sans doute sous-estimée.`;
}

/** Tells which limit applies to the sum of the three parts, if any. */
export function describeLimit({ annexe, daily }: AllowanceEstimate): string | undefined {
  const sum = daily.salaryPart + daily.hoursPart + daily.fixedPart;
  if (sum < daily.floor) {
    return `A + B + C = ${formatCents(sum)}, relevé au plancher de l’annexe ${String(annexe)}.`;
  }
  if (sum > daily.ceiling) return `A + B + C = ${formatCents(sum)}, ramené au plafond.`;
  return undefined;
}

/** Tells why the divisors are not the usual ones. */
export const isLengthened = ({ requiredHours }: AllowanceEstimate) =>
  requiredHours !== REQUIRED_HOURS;
