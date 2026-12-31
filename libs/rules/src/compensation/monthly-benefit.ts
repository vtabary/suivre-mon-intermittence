import type { Annexe } from '../eligibility/credited-hours.ts';
import { workRules } from '../parameters/compensation.ts';
import { truncate } from '../rounding.ts';

export interface MonthWork {
  /** Annexe of the rights, whatever the one of the work. */
  annexe: Annexe;
  /** Days of the month that can be paid without any work. */
  days: number;
  /** Hours of work, a cachet by the day counting for 12. */
  hours: number;
  /** Gross wages, in cents. */
  wagesCents: number;
  /** Gross daily allowance, in cents. */
  dailyCents: number;
  /** Highest total of the wages and of the allowance, in cents. */
  ceilingCents: number;
}

export interface MonthBenefit {
  /** There are too many days of work for anything to be paid. */
  isOverWorkLimit: boolean;
  /** Days that the work takes off. */
  workDays: number;
  /** Days left once the work is taken off. */
  daysAfterWork: number;
  /** The wages and the allowance exceed the ceiling together. */
  isCapped: boolean;
  /** Days that can be paid, under the ceiling. */
  payableDays: number;
  /** What these days pay, in cents, before the days withheld at the start of the rights. */
  payableCents: number;
}

/** Allowance of a month, from its work and its wages. */
export function monthBenefit(month: MonthWork): MonthBenefit {
  const { annexe, days, hours, wagesCents, dailyCents, ceilingCents } = month;
  const { dayHours, maxDays, coefficient } = workRules[annexe];
  const isOverWorkLimit = hours >= maxDays * dayHours;
  const workDays = Math.min(
    isOverWorkLimit ? days : truncate((hours / dayHours) * coefficient),
    days,
  );
  const daysAfterWork = days - workDays;
  const uncapped = daysAfterWork * dailyCents;
  const room = Math.max(ceilingCents - wagesCents, 0);
  const isCapped = uncapped > room;
  return {
    isOverWorkLimit,
    workDays,
    daysAfterWork,
    isCapped,
    payableDays: isCapped ? Math.ceil(room / dailyCents) : daysAfterWork,
    payableCents: isCapped ? room : uncapped,
  };
}
