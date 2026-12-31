import { countDays } from '../civil-date.ts';
import type { DateRange } from './absences.ts';
import type { Annexe } from './credited-hours.ts';
import type { Period } from './reference-period.ts';

export const TEACHING_HOURS = 70;
export const TEACHING_HOURS_FROM_50 = 120;

/**
 * Two thirds of the required hours, rounded up as in the France Travail guide. The teaching hours
 * that count are part of it.
 */
export const trainingCap = (requiredHours: number) => Math.ceil((requiredHours * 2) / 3);

/** Teaching in an approved establishment, related to the person's own profession. */
export interface Teaching {
  /** First day, when the hours cover several of them. All the hours count on that day. */
  date: string;
  /** Last day of the contract. */
  contractEnd: string;
  hours: number;
  /** The contract is not signed yet. The hours count all the same. */
  isPending?: boolean;
}

/** Training that the unemployment insurance does not pay for. */
export interface Training extends DateRange {
  hours: number;
}

/** Hours at most, from the age at the end of the period. An unknown age gives the lowest cap. */
export function teachingCap(birthDate: string | null, { end }: Period): number {
  if (birthDate === null) return TEACHING_HOURS;
  const fiftiethBirthday = `${String(Number(birthDate.slice(0, 4)) + 50)}${birthDate.slice(4)}`;
  return fiftiethBirthday <= end ? TEACHING_HOURS_FROM_50 : TEACHING_HOURS;
}

/**
 * Teaching hours of the period, before the cap. In annexe 8, the contract must be over by the end
 * of the period. In annexe 10, it can go on (Unédic circular 2018-04, sheet 1, 2.1.2.2.1).
 */
export const teachingHours = (teaching: Teaching[], { start, end }: Period, annexe: Annexe) =>
  teaching
    .filter(
      ({ date, contractEnd }) =>
        date >= start && date <= end && (annexe === 10 || contractEnd <= end),
    )
    .reduce((total, { hours }) => total + hours, 0);

/**
 * Training hours of the period, before the cap. No source tells how to split a training that is
 * only partly in the period: its hours are spread evenly over its days.
 */
export const trainingHours = (trainings: Training[], { start, end }: Period) =>
  trainings.reduce((total, training) => {
    const first = training.start > start ? training.start : start;
    const last = training.end < end ? training.end : end;
    if (last < first) return total;
    const share = countDays(first, last) / countDays(training.start, training.end);
    return total + training.hours * share;
  }, 0);
