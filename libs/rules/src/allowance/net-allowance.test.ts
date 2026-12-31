import { describe, expect, it } from 'vitest';
import { averageDailyWage, deductions, pensionContribution } from './net-allowance.ts';

describe('pensionContribution', () => {
  it.each([
    // Examples 18, 19, 20, 21 and 22 of the Unédic circular 2018-04.
    [3913, 8, 700_000, 507, 103],
    [3800, 8, 370_316, 507, 54],
    [6357, 8, 1_800_000, 800, 167],
    [6444, 10, 1_500_000, 700, 199],
    [4400, 10, 370_316, 507, 68],
  ] as const)('of %i in annexe %i', (allowance, annexe, salary, hours, expected) => {
    expect(pensionContribution(allowance, averageDailyWage(salary, hours, annexe))).toBe(expected);
  });

  it('stops at the minimal allowance', () => {
    expect(pensionContribution(3800, averageDailyWage(100_000_000, 507, 8))).toBe(604);
  });

  it('is nothing without hours', () => {
    expect(pensionContribution(3800, averageDailyWage(0, 0, 8))).toBe(0);
  });
});

describe('deductions', () => {
  it('follows example 20 of the Unédic circular 2026-06', () => {
    const taxpayer = { csgRate: 'standard', alsaceMoselle: true } as const;
    expect(deductions(10_880, taxpayer, '2026-09-01')).toEqual({
      csg: 663,
      crds: 53,
      localScheme: 139,
      threshold: 6200,
      netCents: 10_025,
    });
  });

  it('applies the reduced rate, outside Alsace-Moselle', () => {
    const taxpayer = { csgRate: 'reduced', alsaceMoselle: false } as const;
    expect(deductions(10_880, taxpayer, '2026-09-01')).toMatchObject({
      csg: 406,
      crds: 53,
      localScheme: 0,
      netCents: 10_421,
    });
  });

  it('stops at the threshold', () => {
    const taxpayer = { csgRate: 'standard', alsaceMoselle: true } as const;
    expect(deductions(6311, taxpayer, '2026-12-31')).toMatchObject({
      csg: 11,
      crds: 0,
      localScheme: 0,
      netCents: 6300,
    });
    expect(deductions(5000, taxpayer, '2026-12-31')).toMatchObject({ csg: 0, netCents: 5000 });
  });

  it('deducts nothing from whoever is exempt', () => {
    const taxpayer = { csgRate: 'exempt', alsaceMoselle: true } as const;
    expect(deductions(10_880, taxpayer, '2026-09-01').netCents).toBe(10_880);
  });
});
