import { addDays, countDays, firstDayOf, lastDayOf, monthOf } from '../civil-date.ts';
import type { Absence, DateRange } from '../eligibility/absences.ts';
import type { Period } from '../eligibility/reference-period.ts';
import { contributionCeilingOn } from '../parameters/social-security-ceiling.ts';

/** What a contract of annexe 8 or 10 pays, before the deduction for professional expenses. */
export interface ContractPay extends DateRange {
  /** Gross amounts, in cents. Null while they are unknown. */
  entries: { date: string; grossCents: number | null }[];
}

export interface ReferenceSalary {
  /** Gross amounts of the period, in cents. */
  declaredCents: number;
  /** The same, each contract being limited to the ceiling of the contributions. */
  cappedCents: number;
  /** Dates of the period, and those whose gross amount is unknown, which count for nothing. */
  entryCount: number;
  missingCount: number;
  periodDays: number;
  /** Days of maternity, adoption or long-term illness outside the contracts. */
  absenceDays: number;
  /** Reference salary: as if these absences had been paid like the rest of the period. */
  cents: number;
}

/** Wages of a contract on which contributions are due (Unédic circular 2018-04, sheet 1, 2.7.1.2). */
function payCeiling({ start, end }: DateRange): number {
  let total = 0;
  for (let day = start; day <= end;) {
    const last = lastDayOf(monthOf(day));
    const to = end < last ? end : last;
    const yearly = contributionCeilingOn(day);
    total +=
      day === firstDayOf(monthOf(day)) && to === last
        ? yearly / 12
        : Math.round(yearly / 365) * countDays(day, to);
    day = addDays(to, 1);
  }
  return Math.round(total);
}

const lengtheningKinds = new Set<Absence['kind']>(['maternity', 'adoption', 'longTermIllness']);

/**
 * Days of the period that are left out of the average (Unédic circular 2018-04, sheet 1, 2.7.2).
 * Those of a contract are not.
 */
export function leftOutDays(absences: Absence[], contracts: DateRange[], period: Period): number {
  const days = new Set<string>();
  for (const { kind, start, end } of absences) {
    if (!lengtheningKinds.has(kind)) continue;
    const last = end < period.end ? end : period.end;
    for (let day = start > period.start ? start : period.start; day <= last; day = addDays(day, 1))
      if (!contracts.some((contract) => contract.start <= day && contract.end >= day))
        days.add(day);
  }
  return days.size;
}

/**
 * Salary of the period, from the same work as its hours: the contracts that go on after it are left
 * out. The limit over all the employers, more than 190 000 € a year, is not applied.
 */
export function referenceSalary(
  pay: ContractPay[],
  absences: Absence[],
  contracts: DateRange[],
  period: Period,
): ReferenceSalary {
  let declaredCents = 0;
  let cappedCents = 0;
  let entryCount = 0;
  let missingCount = 0;
  for (const { start, end, entries } of pay) {
    if (end > period.end) continue;
    const kept = entries.filter(({ date }) => date >= period.start);
    if (kept.length === 0) continue;
    const declared = kept.reduce((total, { grossCents }) => total + (grossCents ?? 0), 0);
    const covered = { start: start > period.start ? start : period.start, end };
    declaredCents += declared;
    cappedCents += Math.min(declared, payCeiling(covered));
    entryCount += kept.length;
    missingCount += kept.filter(({ grossCents }) => grossCents === null).length;
  }
  const skipped = [...(period.neutralizedDays ?? [])].filter(
    (day) => day >= period.start && day <= period.end,
  ).length;
  const periodDays = countDays(period.start, period.end) - skipped;
  const absenceDays = leftOutDays(absences, contracts, period);
  // The period ends with a contract, whose days are never left out. The guide does not round up.
  const cents =
    absenceDays === 0
      ? cappedCents
      : Math.floor((cappedCents * periodDays) / (periodDays - absenceDays));
  return {
    declaredCents,
    cappedCents,
    entryCount,
    missingCount,
    periodDays,
    absenceDays,
    cents,
  };
}
