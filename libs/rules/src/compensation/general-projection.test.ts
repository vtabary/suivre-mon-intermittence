import { describe, expect, it } from 'vitest';
import { projectGeneralBenefits, type RunningGeneralRights } from './general-projection.ts';
import { estimateGeneralEnd, type Wage } from './general-rights.ts';

const rights: RunningGeneralRights = {
  start: '2025-09-27',
  remainingDays: 100,
  remainingOn: '2026-12-31',
  dailyCents: 10_000,
};
const wage = (date: string, grossCents: number | null): Wage => ({ date, grossCents });
const project = (
  changes: Partial<RunningGeneralRights> = {},
  wages: Wage[] = [],
  today = '2026-12-31',
  csgRate: 'standard' | 'exempt' = 'exempt',
) =>
  projectGeneralBenefits(
    { ...rights, ...changes },
    wages,
    { csgRate, alsaceMoselle: false },
    today,
  );
const paid = (...args: Parameters<typeof project>) =>
  project(...args).months.map(({ month, paidDays }) => [month, paidDays]);

describe('projectGeneralBenefits', () => {
  it('follows the example of the circular', () => {
    // Sheet 7: 57 € a day and 2 100 € of wages leave 4 days.
    const { months } = project({ dailyCents: 5700 }, [wage('2027-01-10', 210_000)]);
    expect(months[1]).toEqual({
      month: '2027-01',
      days: 30,
      unpaidDays: 26,
      wagesCents: 210_000,
      missingCount: 0,
      paidDays: 4,
      grossCents: 22_800,
      netCents: 22_800,
    });
  });

  it('pays 30 days a month, including the one when the days left were counted', () => {
    expect(paid()).toEqual([
      ['2026-12', 30],
      ['2027-01', 30],
      ['2027-02', 30],
      ['2027-03', 30],
      ['2027-04', 10],
    ]);
    const [december] = project({}, [wage('2026-12-10', 100_000), wage('2026-12-11', null)]).months;
    expect(december).toMatchObject({ unpaidDays: 7, paidDays: 23, missingCount: 1 });
  });

  it('starts with today, or before when the days left were counted before', () => {
    expect(paid({ remainingDays: 0 }, [], '2026-11-15')).toEqual([
      ['2026-11', 30],
      ['2026-12', 30],
    ]);
    expect(paid({ remainingDays: 35, remainingOn: '2026-11-30' })).toEqual([
      ['2026-11', 30],
      ['2026-12', 30],
      ['2027-01', 5],
    ]);
    // Nothing is left for the current month.
    expect(paid({ remainingDays: 0, remainingOn: '2026-11-30' })).toEqual([['2026-11', 30]]);
  });

  it('starts with the rights', () => {
    expect(paid({ start: '2026-12-11', remainingDays: 30 })).toEqual([
      ['2026-12', 20],
      ['2027-01', 30],
    ]);
    expect(paid({ start: '2027-01-01', remainingDays: 30 })).toEqual([['2027-01', 30]]);
  });

  it('pays all the days left, until the estimated end', () => {
    const wages = [
      wage('2027-01-15', 100_000),
      wage('2027-02-20', 35_000),
      wage('2027-03-29', 60_000),
    ];
    for (let remainingDays = 1; remainingDays <= 130; remainingDays += 1) {
      const months = project({ remainingDays }, wages).months.slice(1);
      expect(months.reduce((total, { paidDays }) => total + paidDays, 0)).toBe(remainingDays);
      const { end } = estimateGeneralEnd('2026-12-31', remainingDays, 10_000, wages);
      expect(months.at(-1)?.month).toBe(end.slice(0, 7));
      for (const { days, unpaidDays, paidDays } of months) expect(days - unpaidDays).toBe(paidDays);
    }
  });

  it('takes the social deductions off each day', () => {
    const [december] = project({}, [], '2026-12-31', 'standard').months;
    // 98.25 € × 6.2 % and × 0.5 % on 100 €.
    expect(december).toMatchObject({ grossCents: 300_000, netCents: 30 * (10_000 - 609 - 49) });
  });

  it('tells when the parameters of the last year are not known', () => {
    expect(project().isProjected).toBe(false);
    expect(project({ remainingDays: 700 }).isProjected).toBe(true);
  });
});
