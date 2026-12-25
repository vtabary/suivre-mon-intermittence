import { addDays } from '../civil-date.ts';

/** Hours credited for each day of an absence, weekends included. */
export const ABSENCE_DAY_HOURS = 5;

/** Days that follow each other, both ends included. */
export interface DateRange {
  start: string;
  end: string;
}

/**
 * All of them are credited with hours, except `sickness`: between two contracts, it lengthens the
 * reference period instead. During a contract, which it suspends, it is a `contractSickness`.
 */
export type AbsenceKind =
  'maternity' | 'adoption' | 'workAccident' | 'longTermIllness' | 'contractSickness' | 'sickness';

/** Compensated by the social security. */
export interface Absence extends DateRange {
  kind: AbsenceKind;
}

function daysOf(ranges: DateRange[]): Set<string> {
  const days = new Set<string>();
  for (const { start, end } of ranges) {
    for (let day = start; day <= end; day = addDays(day, 1)) days.add(day);
  }
  return days;
}

/** Days credited with hours. A day that belongs to several absences only counts once. */
export const creditedDays = (absences: Absence[]): Set<string> =>
  daysOf(absences.filter(({ kind }) => kind !== 'sickness'));

/**
 * Days of sickness that the reference period skips (Unédic circular 2018-04, sheet 1, 2.1.2.1.1,
 * 2nd case). Those of a contract of annexe 8 or 10, or already credited with hours, are not.
 */
export function neutralizedDays(absences: Absence[], contracts: DateRange[]): Set<string> {
  const sickness = daysOf(absences.filter(({ kind }) => kind === 'sickness'));
  const excluded = [daysOf(contracts), creditedDays(absences)];
  return new Set([...sickness].filter((day) => !excluded.some((days) => days.has(day))));
}
