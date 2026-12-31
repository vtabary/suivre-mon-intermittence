import { describe, expect, it } from 'vitest';
import { incomeCeilingOn } from '../parameters/compensation.ts';
import { monthBenefit, type MonthWork } from './monthly-benefit.ts';

const compute = (changes: Partial<MonthWork>) =>
  monthBenefit({
    annexe: 8,
    days: 30,
    hours: 0,
    wagesCents: 0,
    dailyCents: 6000,
    ceilingCents: 455_952,
    ...changes,
  });

describe('incomeCeilingOn', () => {
  it('gives the amount of the France Travail guide', () => {
    expect(incomeCeilingOn('2024-04-01')).toBe(455_952);
    expect(incomeCeilingOn('2026-12-01')).toBe(472_590);
    expect(incomeCeilingOn('2027-01-01')).toBe(480_850);
  });
});

describe('monthBenefit', () => {
  it('follows example 12 of the France Travail guide', () => {
    expect(compute({ hours: 80, wagesCents: 400_000, dailyCents: 14_000 })).toEqual({
      isOverWorkLimit: false,
      workDays: 14,
      daysAfterWork: 16,
      isCapped: true,
      payableDays: 4,
      payableCents: 55_952,
    });
  });

  it('follows examples 25 to 27 of the Unédic circular 2018-04', () => {
    expect(compute({ hours: 18 })).toMatchObject({ workDays: 3, payableCents: 27 * 6000 });
    expect(compute({ annexe: 10, hours: 36 })).toMatchObject({ workDays: 4, payableDays: 26 });
    expect(
      compute({
        annexe: 10,
        hours: 120,
        wagesCents: 250_000,
        dailyCents: 10_000,
        ceilingCents: 390_600,
      }),
    ).toMatchObject({ workDays: 15, payableDays: 15, payableCents: 140_600 });
  });

  it('pays the whole month without any work', () => {
    expect(compute({})).toMatchObject({ workDays: 0, payableDays: 30, isCapped: false });
  });

  it.each([
    [8, 207, false],
    [8, 208, true],
    [10, 269, false],
    [10, 270, true],
  ] as const)('in annexe %i, %i hours reach the limit: %s', (annexe, hours, isOverWorkLimit) => {
    // The coefficient already takes every day off before the limit.
    expect(compute({ annexe, hours })).toMatchObject({ isOverWorkLimit, payableDays: 0 });
  });

  it('never takes more days off than there are', () => {
    expect(compute({ days: 5, hours: 80 })).toMatchObject({ workDays: 5, payableCents: 0 });
  });

  it('only caps beyond the ceiling', () => {
    expect(compute({ wagesCents: 275_952 })).toMatchObject({ isCapped: false, payableDays: 30 });
    expect(compute({ wagesCents: 275_953 })).toMatchObject({ isCapped: true, payableDays: 30 });
    expect(compute({ wagesCents: 500_000 })).toMatchObject({ isCapped: true, payableDays: 0 });
  });
});
