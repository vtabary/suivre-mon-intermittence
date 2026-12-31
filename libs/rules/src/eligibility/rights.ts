import { addDays, addYears } from '../civil-date.ts';
import { neutralizedDays, type Absence, type DateRange } from './absences.ts';
import {
  countHours,
  roundHours,
  type HoursCount,
  type OtherHours,
  type Work,
} from './count-hours.ts';
import { REQUIRED_HOURS } from './credited-hours.ts';
import { trainingHours } from './learning.ts';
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
  /**
   * The same for the rights obtained in the general scheme. The hours that they used cannot be used
   * again either, but they do not count as rights of annexes 8 and 10.
   */
  generalOpenings?: string[];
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

/** Rights opened over the ten years that end with one of them, itself included. */
export function countOpenings(openings: string[], last: string): number {
  const tenYearsBefore = addYears(last, -10);
  return new Set(openings.filter((one) => one > tenYearsBefore && one <= last)).size;
}

/**
 * Absences, as an examination sees them. A long-term illness is only credited with hours once rights
 * were opened in annexe 8 or 10. Before that, it is a sickness like the others.
 */
export function qualifiedAbsences(
  { absences = [], openings }: Pick<Career, 'absences' | 'openings'>,
  examination: string,
): Absence[] {
  if (lastOpening(openings, examination) !== undefined) return absences;
  return absences.map((absence) =>
    absence.kind === 'longTermIllness' ? { ...absence, kind: 'sickness' } : absence,
  );
}

/** What each search needs: the hours used by the last rights cannot be used again. */
function prepare(career: Career, examination: string) {
  const { contracts } = career;
  const opening = lastOpening(career.openings, examination);
  const general = lastOpening(career.generalOpenings ?? [], examination);
  const used = [opening, general].filter((day) => day !== undefined).sort();
  const last = used.at(-1);
  const qualified = qualifiedAbsences(career, examination);
  return {
    opening,
    earliest: last === undefined ? undefined : addDays(last, 1),
    // Only the rights that follow others in annexes 8 and 10 can be opened over a longer period.
    canLengthen: opening !== undefined && last === opening,
    neutralized: neutralizedDays(qualified, contracts),
    count: (period: Period, requiredHours: number) =>
      countHours(career.works, period, { ...career, absences: qualified }, requiredHours),
  };
}

/**
 * Looks for the hours that open rights on the day of an examination, from the end of the last
 * contract, then of each one before, within twelve months. After previous rights, the period
 * goes back to them at most, 30 days at a time (Unédic circular 2018-04, sheet 1, 2.4.3). After rights
 * of the general scheme, it goes back to them at most too, but always lasts twelve months at most.
 *
 * When no search succeeds, returns the one over 365 days from the last contract. Returns null when
 * no contract can open rights.
 */
export function findRights(examination: string, career: Career): RightsSearch | null {
  const { earliest, canLengthen, neutralized, count } = prepare(career, examination);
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
      if (!canLengthen || earliest === undefined || period.start <= earliest) break;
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
  return { period, count: counted, openings: countOpenings(career.openings, opening) };
}

/** What separates a person from their next rights. */
export interface Progress {
  /** Day on which the rights are examined. */
  examination: string;
  /** Search on that day, planned work included. Null without any contract that can open rights. */
  search: RightsSearch | null;
  requiredHours: number;
  /** Same period as the search, with only the days already over. */
  doneCount: HoursCount | null;
  /** Same period too, without the planned work that waits for a signature. */
  signedCount: HoursCount | null;
  /** Hours that count, from the days already over. */
  doneHours: number;
  /** Hours that the planned work adds to them, under signed contracts. */
  plannedHours: number;
  /** Hours that the planned work adds in turn, under contracts that are not signed yet. */
  pendingHours: number;
  /** Hours still to find once the planned work is done. */
  missingHours: number;
  /** Only looked for at an anniversary. */
  catchUp: CatchUp | null;
}

/** Keeps what comes before a day. */
function careerBefore(day: string, career: Career): Career {
  const last = addDays(day, -1);
  const cut = <T extends DateRange>(ranges: T[] = []) =>
    ranges
      .filter(({ start }) => start <= last)
      .map((range) => (range.end > last ? { ...range, end: last } : range));
  return {
    ...career,
    works: career.works.filter(({ date }) => date < day),
    teaching: career.teaching?.filter(({ date }) => date < day) ?? [],
    absences: cut(career.absences),
    trainings: (career.trainings ?? [])
      .filter(({ start }) => start <= last)
      .map((training) => ({
        start: training.start,
        end: training.end > last ? last : training.end,
        hours: trainingHours([training], { start: training.start, end: last }),
      })),
  };
}

/** Leaves out the planned work of the contracts that are not signed. */
function careerSigned(today: string, career: Career): Career {
  const isKept = ({ date, isPending }: { date: string; isPending?: boolean }) =>
    !isPending || date < today;
  return {
    ...career,
    works: career.works.filter(isKept),
    teaching: career.teaching?.filter(isKept) ?? [],
  };
}

/**
 * Splits the hours of the next search between what is done, planned, waiting for a signature and
 * missing. The current day is not over: its work is still planned. Under a cap, the signed
 * contracts come first.
 *
 * The examination follows the anniversary of the current rights. Without rights, or once that day
 * is over, nothing sets it: it is today when the hours done are enough, or follows the last
 * planned contract. When neither is enough, the one with the most hours is kept.
 */
export function trackProgress(
  today: string,
  career: Career,
  anniversary: string | null = null,
): Progress {
  const planned = anniversary === null ? '' : examinationDate(anniversary, career.contracts);
  const isScheduled = planned >= today;
  let examination = planned;
  let search: RightsSearch | null;
  if (isScheduled) {
    search = findRights(examination, career);
  } else {
    examination = today;
    search = findRights(examination, career);
    const lastEnd = career.contracts.reduce((last, { end }) => (end > last ? end : last), '');
    if (!search?.isMet && lastEnd >= today) {
      const later = findRights(addDays(lastEnd, 1), career);
      if (later && (later.isMet || later.count.hours >= (search?.count.hours ?? 0))) {
        examination = addDays(lastEnd, 1);
        search = later;
      }
    }
  }

  const requiredHours = search?.requiredHours ?? REQUIRED_HOURS;
  const total = search?.count.hours ?? 0;
  const countOnly = (part: Career) =>
    search && prepare(part, examination).count(search.period, requiredHours);
  const doneCount = countOnly(careerBefore(today, career));
  // On their own, the hours done can belong to the other annexe, whose caps may be higher.
  const doneHours = Math.min(doneCount?.hours ?? 0, total);
  const signedCount = countOnly(careerSigned(today, career));
  const signedHours = Math.max(Math.min(signedCount?.hours ?? 0, total), doneHours);
  return {
    examination,
    search,
    requiredHours,
    doneCount,
    signedCount,
    doneHours,
    plannedHours: roundHours(signedHours - doneHours),
    pendingHours: roundHours(total - signedHours),
    missingHours: roundHours(Math.max(requiredHours - total, 0)),
    catchUp: isScheduled ? findCatchUp(examination, career) : null,
  };
}
