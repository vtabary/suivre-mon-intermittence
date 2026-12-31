import { describe, expect, it } from 'vitest';
import {
  countMonths,
  estimateWaiting,
  paidLeaveWaiting,
  salaryWaitingTotal,
  spreadSalaryWaiting,
  type PaidContract,
} from './waiting.ts';

describe('paidLeaveWaiting', () => {
  it('follows example 10 of the France Travail guide', () => {
    expect(paidLeaveWaiting(176)).toEqual({ total: 18, months: Array<number>(9).fill(2) });
  });

  it.each([
    // Days of work, total and days of the first month.
    [0, 0, undefined],
    [9, 0, undefined],
    [10, 1, 1],
    [96, 10, 2],
    [239, 24, 2],
    [240, 25, 3],
    [365, 30, 3],
  ])('gives for %i days of work a total of %i', (workedDays, total, first) => {
    const { months, ...waiting } = paidLeaveWaiting(workedDays);
    expect(waiting.total).toBe(total);
    expect(months[0]).toBe(first);
    expect(months.reduce((sum, days) => sum + days, 0)).toBe(total);
  });
});

describe('spreadSalaryWaiting', () => {
  it('follows example 11 of the France Travail guide', () => {
    expect(spreadSalaryWaiting(32, 9).months).toEqual([4, 4, 4, 4, 4, 4, 4, 4]);
    expect(spreadSalaryWaiting(32, 6).months).toEqual([6, 6, 6, 6, 6, 2]);
  });

  it('is empty without any day', () => {
    expect(spreadSalaryWaiting(0, 12)).toEqual({ total: 0, months: [] });
  });
});

describe('salaryWaitingTotal', () => {
  it('follows example 24 of the Unédic circular 2018-04', () => {
    expect(salaryWaitingTotal(2_500_000, 30_769, 149_847, 4940)).toBe(7);
  });

  it('is never negative', () => {
    expect(salaryWaitingTotal(1_000_000, 10_000, 149_847, 4940)).toBe(0);
  });
});

describe('countMonths', () => {
  it('counts the months that are not whole', () => {
    expect(countMonths('2026-03-16', '2027-03-15')).toBe(13);
    expect(countMonths('2026-12-31', '2027-01-01')).toBe(2);
    expect(countMonths('2026-12-01', '2026-12-31')).toBe(1);
  });
});

describe('estimateWaiting', () => {
  const period = { start: '2026-01-01', end: '2026-12-15' };
  const contract = (changes: Partial<PaidContract>): PaidContract => ({
    annexe: 10,
    start: '2026-06-01',
    end: '2026-06-30',
    entries: [{ date: '2026-06-01', grossCents: 20_000, hours: null }],
    ...changes,
  });
  const estimate = (...contracts: PaidContract[]) =>
    estimateWaiting({
      contracts,
      period,
      averageDailyWage: 20_000,
      start: '2026-12-16',
      end: '2027-12-15',
    });
  const hours = (count: number, date = '2026-06-01') => ({ date, grossCents: 0, hours: count });

  it('counts the days of work of each contract', () => {
    const cachet = { date: '2026-06-01', grossCents: 0, hours: null };
    // The same day only counts once under a contract, but once for each of them.
    expect(estimate(contract({ entries: [cachet, cachet] }), contract({})).workedDays).toBe(2);
    expect(estimate(contract({ annexe: 8, entries: [hours(12)] })).workedDays).toBe(1);
    expect(estimate(contract({ annexe: 8, entries: [hours(160)] })).workedDays).toBe(20);
    expect(estimate(contract({ entries: [hours(160)] })).workedDays).toBe(16);
    // Not more than the days of the contract.
    const short = contract({ annexe: 8, end: '2026-06-02', entries: [hours(40)] });
    expect(estimate(short).workedDays).toBe(2);
  });

  it('counts the wages of all the schemes, but the work of annexes 8 and 10 only', () => {
    expect(
      estimate(
        contract({}),
        // It goes on after the period, but was paid during it.
        contract({ annexe: null, end: '2027-06-30' }),
        contract({ entries: [{ date: '2026-06-01', grossCents: null, hours: null }] }),
      ),
    ).toMatchObject({ workedDays: 2, wagesCents: 40_000, missingCount: 1 });
  });

  it('leaves out what does not belong to the period', () => {
    const entry = (date: string) => ({ date, grossCents: 20_000, hours: null });
    expect(
      estimate(
        contract({ end: '2026-12-16' }),
        contract({ start: '2025-12-01', end: '2026-01-02', entries: [entry('2025-12-31')] }),
        contract({ annexe: null, end: '2027-06-30', entries: [entry('2027-01-01')] }),
      ),
    ).toMatchObject({ workedDays: 0, wagesCents: 0, missingCount: 0 });
  });

  it('uses the minimum wage of the end of the period', () => {
    const paid = contract({ entries: [{ date: '2026-06-01', grossCents: 4_000_000, hours: 8 }] });
    // 40 000 ÷ 1 897,35 × 200 ÷ (3 × 62,55) − 27 = −4,5, then twice the wages: 17,9.
    expect(estimate(paid)).toMatchObject({ monthlySmic: 189_735, dailySmic: 6255 });
    expect(estimate(paid).salary.total).toBe(0);
    expect(estimate(paid, paid).salary).toEqual({ total: 17, months: [3, 3, 3, 3, 3, 2] });
  });
});
