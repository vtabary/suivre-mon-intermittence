import { addDays } from '../civil-date.ts';
import { remainingGeneralDays } from '../compensation/general-rights.ts';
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
  /** Day at the end of which they were counted. Null to use the same number on any day. */
  remainingOn: string | null;
}

/** What the new rights are worth, next to what they must be. Amounts are gross, in cents. */
export interface OptionAmounts {
  /** Days of the new rights that can be paid. */
  days: number;
  newCents: number;
  /** Days left of the current rights on that day, and what they are worth. */
  remainingDays: number;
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
  dailyCents: number | null,
  remainingDays: number | null,
  { daily, waiting }: AllowanceEstimate,
): OptionAmounts | null {
  if (dailyCents === null || remainingDays === null) return null;
  const withheld = WAITING_PERIOD_DAYS + waiting.paidLeave.total + waiting.salary.total;
  const days = Math.max(OPTION_RIGHTS_DAYS - withheld, 0);
  const remainingCents = dailyCents * remainingDays;
  return {
    days,
    newCents: days * daily.cents,
    remainingDays,
    remainingCents,
    requiredCents: Math.round(remainingCents * OPTION_GAIN),
  };
}

/**
 * Looks for the first day on which rights of the general scheme can be given up for those of
 * annexes 8 and 10: today, or any later day. The hours only change after the end of a planned
 * contract, but the days left of the current rights go down until then. The hours must be enough, and
 * so must the amounts, unless the current allowance is low.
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
  const { dailyCents, remainingDays, remainingOn } = rights;
  const isLow = dailyCents !== null && dailyCents <= OPTION_LOW_ALLOWANCE_CENTS;
  const wages = paid.flatMap(({ entries }) => entries);
  /** Days left when a day starts. Without the allowance, the wages cannot be converted into days. */
  const leftOn = (date: string) =>
    remainingDays === null || remainingOn === null || dailyCents === null
      ? remainingDays
      : remainingGeneralDays(addDays(date, -1), remainingOn, remainingDays, dailyCents, wages);

  const tryOn = (date: string): Option | null => {
    const search = findRights(date, career);
    if (!search?.isMet) return null;
    const estimate = estimateAllowance({ examination: date, search }, career, paid, taxpayer);
    if (!estimate) return null;
    const left = leftOn(date);
    const isOver = left === 0;
    const amounts = compareAmounts(dailyCents, left, estimate);
    const isWorth = amounts && amounts.newCents >= amounts.requiredCents;
    return { date, search, estimate, isOver, isLow, amounts, isMet: isOver || isLow || isWorth };
  };

  const ends = career.contracts.map(({ end }) => end).filter((end) => end >= today);
  const days = [today, ...[...new Set(ends)].sort().map((end) => addDays(end, 1))];
  let closest: Option | null = null;
  for (const [index, date] of days.entries()) {
    const option = tryOn(date);
    if (!option) continue;
    if (option.isMet !== false) return option;
    if (gapOf(option) > gapOf(closest)) closest = option;
    if (remainingOn === null) continue;
    // The hours stay the same until the next contract: only the days left change. They open rights
    // for twelve months at most.
    const next = days[index + 1] ?? addDays(option.search.contractEnd, OPTION_RIGHTS_DAYS);
    const { newCents } = option.amounts ?? { newCents: 0 };
    for (let day = addDays(date, 1); day < next; day = addDays(day, 1)) {
      if (newCents < (leftOn(day) ?? 0) * (dailyCents ?? 0) * OPTION_GAIN) continue;
      const later = tryOn(day);
      if (later?.isMet) return later;
    }
  }
  return closest;
}

/** What the new rights are worth beyond what is required. */
const gapOf = (option: Option | null) =>
  option?.amounts ? option.amounts.newCents - option.amounts.requiredCents : -Infinity;
