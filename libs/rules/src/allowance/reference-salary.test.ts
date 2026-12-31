import { describe, expect, it } from 'vitest';
import { referenceSalary, type ContractPay } from './reference-salary.ts';

const period = { start: '2025-07-01', end: '2026-06-30' };
const pay = (start: string, end: string, ...amounts: (number | null)[]): ContractPay => ({
  start,
  end,
  entries: amounts.map((grossCents) => ({ date: start, grossCents })),
});

describe('referenceSalary', () => {
  it('follows example 7 of the France Travail guide', () => {
    const contracts = [{ start: '2026-06-01', end: '2026-06-30' }];
    // 120 days.
    const absences = [{ kind: 'maternity', start: '2026-01-01', end: '2026-04-30' }] as const;
    const salary = referenceSalary(
      [pay('2026-06-01', '2026-06-30', 800_000)],
      [...absences],
      contracts,
      period,
    );
    expect(salary).toMatchObject({ periodDays: 365, absenceDays: 120, cents: 1_191_836 });
  });

  it('only leaves out the absences outside the contracts, within the period', () => {
    const { absenceDays } = referenceSalary(
      [],
      [
        { kind: 'adoption', start: '2025-06-21', end: '2025-07-10' },
        { kind: 'longTermIllness', start: '2025-07-06', end: '2025-07-12' },
        { kind: 'workAccident', start: '2025-08-01', end: '2025-08-10' },
      ],
      [{ start: '2025-07-02', end: '2025-07-03' }],
      period,
    );
    expect(absenceDays).toBe(10);
  });

  it('does not count the days that the period skips', () => {
    const skipping = { ...period, neutralizedDays: new Set(['2025-07-03', '2024-01-01']) };
    expect(referenceSalary([], [], [], skipping).periodDays).toBe(364);
  });

  it('leaves out what is not in the period, and tells what is unknown', () => {
    const salary = referenceSalary(
      [
        pay('2025-06-30', '2025-07-02', 10_000),
        pay('2026-05-01', '2026-05-01', 20_000, null),
        pay('2026-06-30', '2026-07-01', 40_000),
      ],
      [],
      [],
      period,
    );
    expect(salary).toMatchObject({ declaredCents: 20_000, entryCount: 2, missingCount: 1 });
  });

  it('limits each contract to the ceiling of the contributions', () => {
    const capped = (...contract: Parameters<typeof pay>) =>
      referenceSalary([pay(...contract)], [], [], period).cappedCents;
    // 4 × 48 060 € / 365 is 526.68 € a day, and 4 × 4005 € is 16 020 € a month.
    expect(capped('2026-02-10', '2026-02-11', 200_000)).toBe(105_336);
    expect(capped('2026-02-01', '2026-02-28', 5_000_000)).toBe(1_602_000);
    expect(capped('2026-02-01', '2026-03-01', 5_000_000)).toBe(1_654_668);
  });
});
