import { describe, expect, it } from 'vitest';
import { creditedPeriodRequestSchema } from './credited-period.ts';

const maternity = {
  kind: 'maternity',
  startDate: '2026-06-01',
  endDate: '2026-06-02',
  hours: null,
};

/** Paths of the values that are refused. */
const refused = (changes: object) =>
  creditedPeriodRequestSchema
    .safeParse({ ...maternity, ...changes })
    .error?.issues.map(({ path }) => path.join('.'));

describe('creditedPeriodRequestSchema', () => {
  it.each([{}, { endDate: '2026-06-01' }, { kind: 'training', hours: 48 }])(
    'accepts %o',
    (changes) => {
      expect(refused(changes)).toBeUndefined();
    },
  );

  it.each([
    ['kind', { kind: 'holiday' }],
    ['startDate', { startDate: '0026-06-01' }],
    ['endDate', { endDate: '2026-05-31' }],
    ['hours', { hours: 5 }],
    ['hours', { kind: 'training' }],
    ['hours', { kind: 'training', hours: 0 }],
    ['hours', { kind: 'training', hours: 48.5 }],
  ])('refuses %s in %o', (path, changes) => {
    expect(refused(changes)).toEqual([path]);
  });
});
