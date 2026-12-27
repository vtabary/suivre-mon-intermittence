import { describe, expect, it } from 'vitest';
import { neutralizedDays, type Absence } from './absences.ts';
import { countHours, type Work } from './count-hours.ts';
import { referencePeriod } from './reference-period.ts';

const period = referencePeriod('2026-12-31');

const cachet = (
  date: string,
  changes: { contractEnd?: string; employerId?: string } = {},
): Work => ({
  annexe: 10,
  basis: 'day',
  date,
  contractEnd: date,
  employerId: 'a',
  ...changes,
});
const hours = (annexe: 8 | 10, date: string, count: number, employerId = 'a'): Work => ({
  annexe,
  basis: 'hours',
  hours: count,
  date,
  contractEnd: date,
  employerId,
});
const cachets = (count: number, date: string) => Array.from({ length: count }, () => cachet(date));

describe('countHours', () => {
  it('counts nothing without work', () => {
    expect(countHours([], period)).toEqual({
      hours: 0,
      workHours: 0,
      teaching: { declaredHours: 0, cap: 70, hours: 0 },
      training: { declaredHours: 0, cap: 338, hours: 0 },
      absences: { days: 0, hours: 0 },
      months: [],
      capAnnexe: 8,
      hoursByAnnexe: { 8: 0, 10: 0 },
      annexe: null,
    });
  });

  it('counts 43 cachets as 516 hours', () => {
    const works = [...cachets(20, '2026-03-05'), ...cachets(23, '2026-05-05')];
    expect(countHours(works, period)).toMatchObject({ hours: 516, annexe: 10 });
  });

  it.each([506, 507])('counts exactly %i hours', (total) => {
    const works = [
      ...cachets(20, '2026-03-05'),
      ...cachets(20, '2026-04-05'),
      hours(10, '2026-05-05', total - 480),
    ];
    expect(countHours(works, period).hours).toBe(total);
  });

  it('adds decimal hours without error', () => {
    const works = [0.1, 0.2, 7.33].map((count) => hours(8, '2026-03-05', count));
    expect(countHours(works, period).hours).toBe(7.63);
  });

  it('includes both ends of the period', () => {
    const works = ['2025-12-31', '2026-01-01', '2026-12-31', '2027-01-01'].map((date) =>
      cachet(date),
    );
    expect(countHours(works, period).months.map(({ month }) => month)).toEqual([
      '2026-01',
      '2026-12',
    ]);
  });

  it('leaves out a contract that goes on after the period', () => {
    const works = [
      cachet('2026-12-20', { contractEnd: '2026-12-31' }),
      cachet('2026-12-21', { contractEnd: '2027-01-02' }),
    ];
    expect(countHours(works, period).hours).toBe(12);
  });

  it('counts the part inside the period of a contract that started before it', () => {
    const contractEnd = '2026-01-02';
    const works = [cachet('2025-12-31', { contractEnd }), cachet('2026-01-02', { contractEnd })];
    expect(countHours(works, period).hours).toBe(12);
  });

  it.each([
    [28, 336],
    [29, 336],
  ])('counts %i cachets in a month as %i hours', (count, expected) => {
    expect(countHours(cachets(count, '2026-03-05'), period).hours).toBe(expected);
  });

  it('caps each month on its own, and shows the detail', () => {
    const works = [...cachets(2, '2026-04-05'), ...cachets(30, '2026-03-05')];
    expect(countHours(works, period)).toMatchObject({
      hours: 360,
      months: [
        { month: '2026-03', workedHours: 360, cap: 336, hours: 336 },
        { month: '2026-04', workedHours: 24, cap: 336, hours: 24 },
      ],
    });
  });

  it('applies the same cap to the cachets and hours of annexe 10', () => {
    const works = [...cachets(27, '2026-03-05'), hours(10, '2026-03-06', 20)];
    expect(countHours(works, period).hours).toBe(336);
  });

  it('raises the cap of annexe 8 with several employers in the month', () => {
    const first = hours(8, '2026-03-05', 150);
    expect(countHours([first, hours(8, '2026-03-20', 150)], period).hours).toBe(208);
    expect(countHours([first, hours(8, '2026-03-20', 150, 'b')], period).hours).toBe(250);
    // The other employer is in another month.
    const works = [first, hours(8, '2026-03-20', 150), hours(8, '2026-04-05', 10, 'b')];
    expect(countHours(works, period).hours).toBe(218);
  });

  it('separates the two ends of a same month, one year apart', () => {
    // From 11 February 2022 (18 days) to 10 February 2023 (10 days).
    const works = [hours(8, '2022-02-11', 200), hours(8, '2023-02-01', 200)];
    expect(countHours(works, referencePeriod('2023-02-10')).months).toEqual([
      { month: '2022-02', workedHours: 200, cap: 180, wholeMonthCap: 208, hours: 180 },
      { month: '2023-02', workedHours: 200, cap: 100, wholeMonthCap: 208, hours: 100 },
    ]);
  });

  it('adds up both annexes, and keeps the one with the most hours', () => {
    // Example 7 of the Unédic circular 2018-04, spread over several months.
    const works = [
      hours(10, '2026-01-05', 10),
      hours(10, '2026-02-05', 250),
      hours(8, '2026-03-05', 90),
      hours(8, '2026-04-05', 80),
      hours(8, '2026-05-05', 80),
    ];
    expect(countHours(works, period)).toMatchObject({
      hours: 510,
      hoursByAnnexe: { 8: 250, 10: 260 },
      annexe: 10,
    });
  });

  it('applies the cap of the annexe kept to the work of both', () => {
    const works = [...cachets(20, '2026-03-05'), hours(8, '2026-03-06', 200)];
    expect(countHours(works, period)).toMatchObject({
      hours: 336,
      hoursByAnnexe: { 8: 200, 10: 240 },
      annexe: 10,
    });
  });

  it('does not choose between two equal annexes, and counts the lowest result', () => {
    const works = [...cachets(10, '2026-03-05'), hours(8, '2026-03-06', 120)];
    expect(countHours(works, period)).toMatchObject({
      hours: 208,
      hoursByAnnexe: { 8: 120, 10: 120 },
      annexe: null,
    });
  });

  it('adds the other hours to the work, and never lets them choose the annexe', () => {
    const count = countHours([cachet('2026-03-05'), hours(8, '2026-04-05', 10)], period, {
      teaching: [{ date: '2026-05-01', contractEnd: '2026-05-31', hours: 40 }],
      trainings: [{ start: '2026-06-01', end: '2026-06-05', hours: 35 }],
      absences: [{ kind: 'maternity', start: '2026-07-01', end: '2026-07-10' }],
    });
    expect(count).toMatchObject({
      hours: 22 + 40 + 35 + 50,
      workHours: 22,
      teaching: { declaredHours: 40, cap: 70, hours: 40 },
      training: { declaredHours: 35, cap: 298, hours: 35 },
      absences: { days: 10, hours: 50 },
      hoursByAnnexe: { 8: 10, 10: 12 },
      annexe: 10,
    });
  });

  it('counts teaching and training for 338 hours at most together', () => {
    const count = countHours([], period, {
      teaching: [{ date: '2026-05-01', contractEnd: '2026-05-31', hours: 100 }],
      trainings: [{ start: '2026-06-01', end: '2026-12-01', hours: 400 }],
    });
    expect(count).toMatchObject({
      hours: 338,
      teaching: { declaredHours: 100, cap: 70, hours: 70 },
      training: { declaredHours: 400, cap: 268, hours: 268 },
    });
  });

  it('counts the teaching of a contract that goes on in annexe 10, but not in annexe 8', () => {
    const teaching = [{ date: '2026-10-01', contractEnd: '2027-06-30', hours: 30 }];
    const total = (works: Work[]) => countHours(works, period, { teaching }).hours;
    expect(total([cachet('2026-03-05')])).toBe(42);
    expect(total([hours(8, '2026-03-05', 12)])).toBe(12);
    // The annexe is unknown: the lowest result is kept.
    expect(total([cachet('2026-03-05'), hours(8, '2026-03-05', 12)])).toBe(24);
  });

  it('only counts the days of absence inside the period, each of them once', () => {
    const { absences } = countHours([], period, {
      absences: [
        { kind: 'workAccident', start: '2025-12-20', end: '2026-01-02' },
        { kind: 'maternity', start: '2026-03-01', end: '2026-03-10' },
        { kind: 'longTermIllness', start: '2026-03-06', end: '2026-03-15' },
        { kind: 'sickness', start: '2026-05-01', end: '2026-05-31' },
        { kind: 'contractSickness', start: '2026-12-31', end: '2027-01-15' },
      ],
    });
    expect(absences).toEqual({ days: 2 + 15 + 1, hours: 90 });
  });

  it('finds older work when a sickness lengthens the period', () => {
    const works = [cachet('2025-12-25'), cachet('2026-12-31')];
    expect(countHours(works, period).hours).toBe(12);
    const sickness: Absence = { kind: 'sickness', start: '2026-06-01', end: '2026-06-10' };
    const longer = referencePeriod('2026-12-31', neutralizedDays([sickness], []));
    expect(countHours(works, longer).hours).toBe(24);
  });
});
