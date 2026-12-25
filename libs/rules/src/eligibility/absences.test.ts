import { describe, expect, it } from 'vitest';
import { creditedDays, neutralizedDays, type AbsenceKind } from './absences.ts';

const absence = (kind: AbsenceKind, start: string, end = start) => ({ kind, start, end });

describe('creditedDays', () => {
  it('has every kind but the sickness between two contracts', () => {
    const days = creditedDays([
      absence('maternity', '2026-01-31', '2026-02-01'),
      absence('adoption', '2026-03-01'),
      absence('workAccident', '2026-03-02'),
      absence('longTermIllness', '2026-03-03'),
      absence('contractSickness', '2026-03-04'),
      absence('sickness', '2026-03-05'),
    ]);
    expect([...days]).toEqual([
      '2026-01-31',
      '2026-02-01',
      '2026-03-01',
      '2026-03-02',
      '2026-03-03',
      '2026-03-04',
    ]);
  });
});

describe('neutralizedDays', () => {
  it('leaves out the days of a contract, and those credited with hours', () => {
    const absences = [
      absence('sickness', '2026-03-01', '2026-03-05'),
      absence('longTermIllness', '2026-03-05', '2026-03-10'),
    ];
    const contract = { start: '2026-02-20', end: '2026-03-01' };
    expect([...neutralizedDays(absences, [contract])]).toEqual([
      '2026-03-02',
      '2026-03-03',
      '2026-03-04',
    ]);
  });
});
