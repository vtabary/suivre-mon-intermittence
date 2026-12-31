import { addDays } from '../civil-date.ts';
import { findRights, type Career, type RightsSearch } from '../eligibility/rights.ts';
import {
  OPTION_GAIN,
  OPTION_LOW_ALLOWANCE_CENTS,
  OPTION_RIGHTS_DAYS,
} from '../parameters/option.ts';
import { WAITING_PERIOD_DAYS } from '../parameters/waiting.ts';
import { estimateAllowance, type AllowanceEstimate } from './estimate.ts';
import type { Taxpayer } from './net-allowance.ts';
import type { PaidContract } from './waiting.ts';

/** Rights that run in the general scheme. */
export interface GeneralRights {
  /** Gross daily allowance, in cents. Null while it is unknown. */
  dailyCents: number | null;
  /** Days of allowance that are left. Null while they are unknown. */
  remainingDays: number | null;
}

/** What the new rights are worth, next to what they must be. Amounts are gross, in cents. */
export interface OptionAmounts {
  /** Days of the new rights that can be paid. */
  days: number;
  newCents: number;
  /** Left of the current rights. */
  remainingCents: number;
  requiredCents: number;
}

export interface Option {
  /** First day on which the request can be made. */
  date: string;
  search: RightsSearch;
  estimate: AllowanceEstimate;
  /** No day of the current rights is left: new ones open without giving anything up. */
  isOver: boolean;
  /** The current allowance is low enough for the amounts not to be compared. */
  isLow: boolean;
  /** Null while something is unknown about the current rights. */
  amounts: OptionAmounts | null;
  /** Null when the hours are enough but the amounts are unknown. */
  isMet: boolean | null;
}

function compareAmounts(
  { dailyCents, remainingDays }: GeneralRights,
  { daily, waiting }: AllowanceEstimate,
): OptionAmounts | null {
  if (dailyCents === null || remainingDays === null) return null;
  const withheld = WAITING_PERIOD_DAYS + waiting.paidLeave.total + waiting.salary.total;
  const days = Math.max(OPTION_RIGHTS_DAYS - withheld, 0);
  const remainingCents = dailyCents * remainingDays;
  return {
    days,
    newCents: days * daily.cents,
    remainingCents,
    requiredCents: Math.round(remainingCents * OPTION_GAIN),
  };
}

/**
 * Looks for the first day on which rights of the general scheme can be given up for those of
 * annexes 8 and 10: today, or the day after the end of a planned contract. The hours must be enough,
 * and so must the amounts, unless the current allowance is low.
 *
 * When the amounts are never enough, returns the day on which they come closest. Returns null when
 * the hours are never enough.
 */
export function findOption(
  today: string,
  career: Career,
  paid: PaidContract[],
  taxpayer: Taxpayer,
  rights: GeneralRights,
): Option | null {
  const ends = career.contracts.map(({ end }) => end).filter((end) => end >= today);
  const days = [today, ...[...new Set(ends)].sort().map((end) => addDays(end, 1))];
  const isOver = rights.remainingDays === 0;
  const isLow = rights.dailyCents !== null && rights.dailyCents <= OPTION_LOW_ALLOWANCE_CENTS;
  let closest: Option | null = null;
  for (const date of days) {
    const search = findRights(date, career);
    if (!search?.isMet) continue;
    const estimate = estimateAllowance({ examination: date, search }, career, paid, taxpayer);
    if (!estimate) continue;
    const amounts = compareAmounts(rights, estimate);
    const isWorth = amounts && amounts.newCents >= amounts.requiredCents;
    const option = {
      date,
      search,
      estimate,
      isOver,
      isLow,
      amounts,
      isMet: isOver || isLow || isWorth,
    };
    if (option.isMet !== false) return option;
    if ((amounts?.newCents ?? 0) > (closest?.amounts?.newCents ?? -1)) closest = option;
  }
  return closest;
}
