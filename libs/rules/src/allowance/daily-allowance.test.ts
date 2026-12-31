import { describe, expect, it } from 'vitest';
import { allowanceCeilingOn, exemptionThresholdOn } from '../parameters/allowance.ts';
import { dailyAllowance, type AllowanceBasis } from './daily-allowance.ts';

const calculate = (changes: Partial<AllowanceBasis>) =>
  dailyAllowance({
    annexe: 8,
    salaryCents: 1_800_000,
    hours: 800,
    requiredHours: 507,
    periodEnd: '2026-06-30',
    start: '2026-07-01',
    ...changes,
  });

describe('dailyAllowance', () => {
  it('follows example 6 of the France Travail guide', () => {
    expect(calculate({})).toMatchObject({
      salaryPart: 3980,
      hoursPart: 1220,
      fixedPart: 1278,
      cents: 6478,
    });
  });

  it('uses the formula of annexe 10', () => {
    // 31.96 × (0.36 × 13 700 + 0.05 × 1300) / 5000, then 31.96 × (0.26 × 690 + 0.08 × 10) / 507.
    expect(calculate({ annexe: 10, salaryCents: 1_500_000, hours: 700 })).toMatchObject({
      salaryPart: 3194,
      hoursPart: 1135,
      fixedPart: 2237,
      cents: 6566,
    });
  });

  it.each([
    [8, 3800],
    [10, 4400],
  ] as const)('raises the allowance of annexe %i to its floor', (annexe, cents) => {
    expect(calculate({ annexe, salaryCents: 0, hours: 507 }).cents).toBe(cents);
  });

  it('limits the allowance to its ceiling', () => {
    expect(calculate({ salaryCents: 100_000_000 }).cents).toBe(18_118);
    expect(calculate({ salaryCents: 100_000_000, start: '2027-01-01' }).cents).toBe(18_435);
  });

  it('changes the divisors when the reference period is lengthened', () => {
    // 549 hours, at the minimum wage of the last day of the period.
    const daily = calculate({ requiredHours: 549 });
    expect(daily.salaryDivisor).toBe(549 * 1231);
    expect(daily).toMatchObject({ salaryPart: 2945, hoursPart: 1127 });
  });
});

describe('parameters', () => {
  it('gives the published ceilings', () => {
    expect(allowanceCeilingOn('2024-01-01')).toBe(17_480);
    expect(allowanceCeilingOn('2026-07-01')).toBe(18_118);
  });

  it('keeps the last ceiling known', () => {
    expect(allowanceCeilingOn('2030-01-01')).toBe(allowanceCeilingOn('2027-01-01'));
  });

  it.each([
    ['2025-12-31', 6000],
    ['2026-01-01', 6100],
    ['2026-06-01', 6200],
    ['2026-12-01', 6300],
  ])('gives the threshold of the deductions on %s', (date, cents) => {
    expect(exemptionThresholdOn(date)).toBe(cents);
  });
});
