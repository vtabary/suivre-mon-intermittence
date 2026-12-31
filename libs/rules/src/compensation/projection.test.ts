import { describe, expect, it } from 'vitest';
import type { PaidContract } from '../allowance/waiting.ts';
import type { Absence } from '../eligibility/absences.ts';
import { projectBenefits, type RunningRights } from './projection.ts';

const taxpayer = { csgRate: 'standard', alsaceMoselle: false } as const;
const rights: RunningRights = {
  annexe: 10,
  start: '2026-01-01',
  end: '2026-12-31',
  dailyCents: 6000,
  paidLeaveDays: 0,
  salaryDays: 0,
};
/** Contract of a single entry. */
const work = (date: string, hours: number | null, grossCents: number | null): PaidContract => ({
  annexe: 10,
  start: date,
  end: date,
  entries: [{ date, hours, grossCents }],
});
const project = (
  changes: Partial<RunningRights>,
  contracts: PaidContract[] = [],
  absences: Absence[] = [],
) => projectBenefits({ ...rights, ...changes }, contracts, absences, taxpayer);
const withheld = (projection: ReturnType<typeof project>, count: number) =>
  projection.months
    .slice(0, count)
    .map(({ withheld: { waitingPeriod, paidLeave, salary } }) => [
      waitingPeriod,
      paidLeave,
      salary,
    ]);

describe('projectBenefits', () => {
  it('covers each month of the rights, from the first to the last day', () => {
    const { months } = project({ start: '2026-03-21', end: '2027-03-20' });
    expect(months).toHaveLength(13);
    expect(months[0]).toMatchObject({ month: '2026-03', days: 11, paidDays: 4 });
    expect(months[1]).toMatchObject({ days: 30, paidDays: 30, grossCents: 180_000 });
    expect(months[12]).toMatchObject({ month: '2027-03', days: 20 });
  });

  it('counts the work of all the schemes, in the month of its date', () => {
    const { months } = project({}, [
      work('2026-02-10', null, 20_000),
      { ...work('2026-02-28', 6, null), annexe: null },
      work('2025-12-31', null, 20_000),
    ]);
    // 18 ÷ 10 × 1,3 = 2,34.
    expect(months[1]).toMatchObject({
      hours: 18,
      wagesCents: 20_000,
      missingCount: 1,
      workDays: 2,
      paidDays: 26,
    });
    expect(months[0]?.hours).toBe(0);
  });

  it('does not pay the days that the social security compensates', () => {
    const { months } = project(
      {},
      [],
      [
        { kind: 'sickness', start: '2026-02-20', end: '2026-03-02' },
        // The same days only count once.
        { kind: 'maternity', start: '2026-02-27', end: '2026-02-28' },
      ],
    );
    expect(months[1]).toMatchObject({ days: 28, absenceDays: 9, paidDays: 19 });
    expect(months[2]).toMatchObject({ absenceDays: 2, paidDays: 29 });
  });

  it('withholds the days in order, from the first month', () => {
    const projection = project({ paidLeaveDays: 5, salaryDays: 9 });
    expect(withheld(projection, 6)).toEqual([
      [7, 2, 2],
      [0, 2, 2],
      [0, 1, 2],
      [0, 0, 2],
      [0, 0, 1],
      [0, 0, 0],
    ]);
    expect(projection.months[0]).toMatchObject({ payableDays: 31, paidDays: 20 });
    expect(projection.left).toEqual({ waitingPeriod: 0, paidLeave: 0, salary: 0 });
  });

  it('starts to spread them once the waiting period is over', () => {
    // Example 24 of the Unédic circular: the waiting period ends on the next month.
    const projection = project({ start: '2026-01-29', paidLeaveDays: 10, salaryDays: 7 });
    expect(withheld(projection, 3)).toEqual([
      [3, 0, 0],
      [4, 2, 1],
      [0, 2, 1],
    ]);
  });

  it('postpones what a month cannot take', () => {
    // 220 hours take 28 days off: none is left in February.
    const projection = project({ paidLeaveDays: 6, salaryDays: 8 }, [work('2026-02-01', 220, 0)]);
    expect(withheld(projection, 4)).toEqual([
      [7, 2, 1],
      [0, 0, 0],
      [0, 4, 2],
      [0, 0, 1],
    ]);
  });

  it('tells what could not be withheld by the end', () => {
    const { left, months } = project({ end: '2026-01-08', paidLeaveDays: 6 });
    expect(months[0]).toMatchObject({ paidDays: 0, grossCents: 0, netCents: 0 });
    expect(left).toEqual({ waitingPeriod: 0, paidLeave: 5, salary: 0 });
  });

  it('withholds the days from what is left under the ceiling', () => {
    // 4 725,90 − 4 600 = 125,90 €: 3 days at 60 €, less 2 for the paid leave.
    const capped = project({ paidLeaveDays: 4 }, [work('2026-02-01', 10, 460_000)]);
    expect(capped.months[1]).toMatchObject({ isCapped: true, payableDays: 3, grossCents: 6000 });
    const whole = project({}, [work('2026-02-01', 10, 460_000)]);
    expect(whole.months[1]).toMatchObject({ paidDays: 3, grossCents: 12_590 });
  });

  it('deducts the social contributions of each day', () => {
    // At 100 € a day: 98,25 € × (6,2 % + 0,5 %) = 6,09 + 0,49.
    const { months } = project({ dailyCents: 10_000 });
    expect(months[1]).toMatchObject({ grossCents: 280_000, netCents: 28 * 9342 });
  });

  it('tells when the parameters are not known yet', () => {
    expect(project({}).isProjected).toBe(false);
    expect(project({ start: '2027-06-01', end: '2028-05-31' }).isProjected).toBe(true);
  });
});
