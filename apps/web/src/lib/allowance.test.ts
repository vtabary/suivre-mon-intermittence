import type { AllowanceEstimate, ReferenceSalary } from '@smi/rules';
import type { Contract } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import { describeLimit, describeMissing, hasSalary, toPaid } from './allowance';

const contract = (annexe: Contract['annexe']): Contract => ({
  id: annexe,
  employerId: 'a',
  label: '',
  annexe,
  status: 'signed',
  startDate: '2026-06-01',
  endDate: '2026-06-03',
  createdAt: '2026-06-01T10:00:00.000Z',
  paidOn: null,
  entries: [
    { id: 'e', date: '2026-06-02', basis: 'hours', hours: 8, rehearsal: false, grossCents: 9000 },
  ],
});

const salary = (entryCount: number, missingCount: number): ReferenceSalary => ({
  declaredCents: 0,
  cappedCents: 0,
  entryCount,
  missingCount,
  periodDays: 365,
  absenceDays: 0,
  cents: 0,
});

const plain = (text: string | undefined) => text?.replace(/\s/g, ' ');

describe('toPaid', () => {
  it('tells the contracts of annexes 8 and 10 from the others', () => {
    const contracts = (['8', '10', 'teaching', 'general'] as const).map(contract);
    const pay = {
      start: '2026-06-01',
      end: '2026-06-03',
      entries: [{ date: '2026-06-02', grossCents: 9000, hours: 8 }],
    };
    expect(toPaid(contracts)).toEqual([8, 10, null, null].map((annexe) => ({ annexe, ...pay })));
  });
});

describe('missing amounts', () => {
  it('needs one amount at least', () => {
    expect(hasSalary(salary(2, 2))).toBe(false);
    expect(hasSalary(salary(2, 1))).toBe(true);
  });

  it('are counted', () => {
    expect(describeMissing(salary(3, 0))).toBeUndefined();
    expect(plain(describeMissing(salary(3, 1)))).toBe(
      '1 date n’a pas de brut et compte pour 0 € : l’allocation est sans doute sous-estimée.',
    );
    expect(plain(describeMissing(salary(3, 2)))).toContain('2 dates n’ont pas de brut et comptent');
  });
});

describe('describeLimit', () => {
  const limit = (salaryPart: number) =>
    plain(
      describeLimit({
        annexe: 10,
        daily: { salaryPart, hoursPart: 1000, fixedPart: 2237, floor: 4400, ceiling: 18_118 },
      } as AllowanceEstimate),
    );

  it('names the floor or the ceiling', () => {
    expect(limit(100)).toBe('A + B + C = 33,37 €, relevé au plancher de l’annexe 10.');
    expect(limit(3000)).toBeUndefined();
    expect(limit(20_000)).toBe('A + B + C = 232,37 €, ramené au plafond.');
  });
});
