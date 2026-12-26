import { addDays, addYears } from '../civil-date.ts';
import { neutralizedDays, type Absence, type DateRange } from './absences.ts';
import { countHours, type HoursCount, type OtherHours, type Work } from './count-hours.ts';
import { REQUIRED_HOURS } from './credited-hours.ts';
import { lengthen, referencePeriod, type Period } from './reference-period.ts';

/** Days added at once to the reference period of a readmission, and hours that each step requires. */
export const EXTENSION_DAYS = 30;
export const EXTENSION_HOURS = 42;

/** Hours that give access to the catch-up clause. */
export const CATCH_UP_HOURS = 338;
/** Rights opened over ten years that prove the seniority required by the catch-up clause. */
export const CATCH_UP_OPENINGS = 5;

/** All that is needed to look for rights in annexes 8 and 10. */
export interface Career extends OtherHours {
  works: Work[];
  /** Contracts of annexes 8 and 10. */
  contracts: DateRange[];
  /** End of the contract that opened each of the rights already obtained in annexes 8 and 10. */
  openings: string[];
}

export interface RightsSearch {
  /** End of the contract from which the hours are searched. */
  contractEnd: string;
  period: Period;
  /** 507 hours, and 42 more for each step that lengthens the period. */
  requiredHours: number;
  count: HoursCount;
  /** Tells whether the hours are enough. */
  isMet: boolean;
}

export interface CatchUp {
  period: Period;
  count: HoursCount;
  /**
   * Rights opened over the ten years that end with the opening of the current ones. Under
   * `CATCH_UP_OPENINGS`, 2535 hours over the same years are enough too.
   */
  openings: number;
}

/** Last day of the rights: twelve months from date to date after the end of the contract. */
export const anniversaryOf = (contractEnd: string) => addYears(contractEnd, 1);

/**
 * Day on which the rights are examined again: the day after the anniversary, or the first day
 * without a contract of annexe 8 or 10 when there is one on the anniversary.
 */
export function examinationDate(anniversary: string, contracts: DateRange[]): string {
  let day = anniversary;
  for (;;) {
    const ends = contracts.filter(({ start, end }) => start <= day && end >= day);
    if (ends.length === 0) break;
    day = addDays(
      ends.reduce((last, { end }) => (end > last ? end : last), day),
      1,
    );
  }
  return day > anniversary ? day : addDays(anniversary, 1);
}

/** End of the contract that opened the last rights before an examination. */
const lastOpening = (openings: string[], examination: string) =>
  openings
    .filter((opening) => opening < examination)
    .sort()
    .at(-1);

/** What each search needs: the hours used by the last rights cannot be used again. */
function prepare({ absences = [], contracts, openings, ...career }: Career, examination: string) {
  const opening = lastOpening(openings, examination);
  // A long-term illness is only credited with hours once rights were opened in annexe 8 or 10.
  // Before that, it is a sickness like the others.
  const qualified = absences.map((absence): Absence =>
    absence.kind === 'longTermIllness' && opening === undefined
      ? { ...absence, kind: 'sickness' }
      : absence,
  );
  return {
    opening,
    earliest: opening === undefined ? undefined : addDays(opening, 1),
    neutralized: neutralizedDays(qualified, contracts),
    count: (period: Period, requiredHours: number) =>
      countHours(career.works, period, { ...career, absences: qualified }, requiredHours),
  };
}

/**
 * Looks for the hours that open rights on the day of an examination, from the end of the last
 * contract, then of each one before, within twelve months. After previous rights, the period
 * goes back to them at most, 30 days at a time (Unédic circular 2018-04, sheet 1, 2.4.3).
 *
 * When no search succeeds, returns the one over 365 days from the last contract. Returns null when
 * no contract can open rights.
 */
export function findRights(examination: string, career: Career): RightsSearch | null {
  const { earliest, neutralized, count } = prepare(career, examination);
  const oldest = addYears(examination, -1);
  const contractEnds = [...new Set(career.contracts.map(({ end }) => end))]
    .filter((end) => end < examination && end >= oldest && end >= (earliest ?? ''))
    .sort()
    .reverse();

  let shortfall: RightsSearch | null = null;
  for (const contractEnd of contractEnds) {
    let period = referencePeriod(contractEnd, neutralized, earliest);
    let requiredHours = REQUIRED_HOURS;
    for (;;) {
      const counted = count(period, requiredHours);
      const isMet = counted.hours >= requiredHours;
      const search = { contractEnd, period, requiredHours, count: counted, isMet };
      if (isMet) return search;
      shortfall ??= search;
      if (earliest === undefined || period.start <= earliest) break;
      period = lengthen(period, EXTENSION_DAYS, earliest);
      requiredHours += EXTENSION_HOURS;
    }
  }
  return shortfall;
}

/**
 * Tells whether the hours give access to the catch-up clause, when they do not open rights on the
 * day of the examination. Whether the seniority is enough remains to be checked. Returns null
 * when the clause does not apply.
 */
export function findCatchUp(examination: string, career: Career): CatchUp | null {
  const { opening, earliest, neutralized, count } = prepare(career, examination);
  if (opening === undefined || findRights(examination, career)?.isMet) return null;
  const period = referencePeriod(addDays(examination, -1), neutralized, earliest);
  const counted = count(period, CATCH_UP_HOURS);
  if (counted.hours < CATCH_UP_HOURS) return null;
  const tenYearsBefore = addYears(opening, -10);
  const openings = new Set(career.openings.filter((one) => one > tenYearsBefore && one <= opening))
    .size;
  return { period, count: counted, openings };
}
