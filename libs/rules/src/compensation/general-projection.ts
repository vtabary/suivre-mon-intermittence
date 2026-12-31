import { deductions, type Taxpayer } from '../allowance/net-allowance.ts';
import { addDays, firstDayOf, lastDayOf, monthOf } from '../civil-date.ts';
import { GENERAL_MONTH_DAYS } from '../parameters/option.ts';
import { LAST_KNOWN_YEAR } from '../parameters/social-security-ceiling.ts';
import {
  estimateGeneralEnd,
  payableGeneralDays,
  remainingGeneralDays,
  type Wage,
} from './general-rights.ts';

/** Rights of the general scheme that run, as the portal of France Travail shows them. */
export interface RunningGeneralRights {
  /** First day. */
  start: string;
  /** Days left at the end of a given day. */
  remainingDays: number;
  remainingOn: string;
  /** Gross daily allowance, in cents. */
  dailyCents: number;
}

export interface GeneralMonth {
  /** Formatted as YYYY-MM. */
  month: string;
  /** Allowances that belong to the rights: 30 for a whole month, whatever its length. */
  days: number;
  /** Those that the wages take off. They stay due. */
  unpaidDays: number;
  wagesCents: number;
  /** Dates whose gross amount is unknown, which count for nothing. */
  missingCount: number;
  paidDays: number;
  /** What is paid, before then after the social deductions, in cents. */
  grossCents: number;
  netCents: number;
}

export interface GeneralProjection {
  months: GeneralMonth[];
  /** The rights end after the last year whose parameters are known. */
  isProjected: boolean;
}

/**
 * Estimates what each month pays until the expected end of the rights, under the same rules as that
 * end. It starts with the month of `today`, or of the day on which the days left were counted when
 * it comes before. Up to that day, the number of days left limits nothing: they were already paid.
 */
export function projectGeneralBenefits(
  { start, remainingDays, remainingOn, dailyCents }: RunningGeneralRights,
  wages: Wage[],
  taxpayer: Taxpayer,
  today: string,
): GeneralProjection {
  const { end } = estimateGeneralEnd(remainingOn, remainingDays, dailyCents, wages);
  const leftOn = (day: string) =>
    remainingGeneralDays(day, remainingOn, remainingDays, dailyCents, wages);
  const from = firstDayOf(monthOf(today < remainingOn ? today : remainingOn));
  const months: GeneralMonth[] = [];
  for (let first = start > from ? start : from; first <= end;) {
    const month = monthOf(first);
    const last = lastDayOf(month) < end ? lastDayOf(month) : end;
    const before = Number(first.slice(8)) - 1;
    const reached =
      last === lastDayOf(month)
        ? GENERAL_MONTH_DAYS
        : Math.min(Number(last.slice(8)), GENERAL_MONTH_DAYS);
    const available = Math.max(reached - before, 0);
    const payable = payableGeneralDays(available, dailyCents, wages, first, last);
    // A short month can be the last one with fewer days left than it could pay.
    const paidDays = first > remainingOn ? Math.min(payable, leftOn(addDays(first, -1))) : payable;
    const unpaidDays = available - payable;
    const worked = wages.filter(({ date }) => date >= first && date <= last);
    const grossCents = paidDays * dailyCents;
    // The deductions are due on each day.
    const { netCents } = deductions(dailyCents, taxpayer, first);
    months.push({
      month,
      days: paidDays + unpaidDays,
      unpaidDays,
      wagesCents: worked.reduce((total, wage) => total + (wage.grossCents ?? 0), 0),
      missingCount: worked.filter((wage) => wage.grossCents === null).length,
      paidDays,
      grossCents,
      netCents: paidDays * netCents,
    });
    first = addDays(last, 1);
  }
  return { months, isProjected: Number(end.slice(0, 4)) > LAST_KNOWN_YEAR };
}
