import type { Contract, CreditedPeriod } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import { listEntries } from '@/lib/payments';
import { addMonths, addYears, indexDays, listWeeks, readMonth, readYear } from './calendar';

describe('listWeeks', () => {
  it.each([
    // A month that starts on a Monday, on a Sunday, and that fills exactly four weeks.
    ['2026-06', 5, 0, 30],
    ['2026-11', 6, 6, 30],
    ['2027-02', 4, 0, 28],
    ['2028-02', 5, 1, 29],
    ['2026-03', 6, 6, 31],
  ])('places the days of %s', (month, weekCount, offset, dayCount) => {
    const weeks = listWeeks(month);
    expect(weeks).toHaveLength(weekCount);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks[0]?.indexOf(`${month}-01`)).toBe(offset);
    const days = weeks.flat().filter((day) => day !== undefined);
    expect(days).toHaveLength(dayCount);
    expect(days.at(-1)).toBe(`${month}-${String(dayCount)}`);
  });
});

describe('addMonths and addYears', () => {
  it('change the year when needed', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
  });

  it('stop at the dates that a contract can have', () => {
    expect(addMonths('2000-01', -1)).toBeUndefined();
    expect(addMonths('2099-12', 1)).toBeUndefined();
    expect(addYears('2000', -1)).toBeUndefined();
    expect(addYears('2099', 1)).toBeUndefined();
    expect(addYears('2026', 1)).toBe('2027');
  });
});

describe('readMonth and readYear', () => {
  it.each([null, '', '2026', '2026-13', '2026-6', '1999-12', '2026-06-01'])(
    'refuse the month %s',
    (text) => {
      expect(readMonth(text)).toBeUndefined();
    },
  );
  it.each([null, '', '26', '1999', '2100', '2026-06'])('refuse the year %s', (text) => {
    expect(readYear(text)).toBeUndefined();
  });

  it('accept the others', () => {
    expect(readMonth('2026-06')).toBe('2026-06');
    expect(readYear('2026')).toBe('2026');
  });
});

describe('indexDays', () => {
  const contract: Contract = {
    id: 'c',
    employerId: 'a',
    label: '',
    annexe: '8',
    status: 'signed',
    startDate: '2026-06-10',
    endDate: '2026-06-12',
    createdAt: '2026-06-01T10:00:00.000Z',
    entries: [
      {
        id: 'e',
        date: '2026-06-10',
        basis: 'hours',
        hours: 24,
        rehearsal: false,
        grossCents: null,
        paidOn: null,
      },
    ],
  };
  const period: CreditedPeriod = {
    id: 'p',
    kind: 'sickness',
    startDate: '2026-06-12',
    endDate: '2026-06-13',
    hours: null,
  };
  const dayOf = indexDays(
    [contract],
    listEntries([contract], '2026-06-11'),
    [period],
    '2026-06-14',
  );

  it('marks the anniversary', () => {
    expect(dayOf('2026-06-14').isAnniversary).toBe(true);
    expect(dayOf('2026-06-13').isAnniversary).toBe(false);
  });

  it.each([
    ['2026-06-09', 0, 0, 0],
    ['2026-06-10', 1, 0, 0],
    ['2026-06-11', 0, 1, 0],
    ['2026-06-12', 0, 1, 1],
    ['2026-06-13', 0, 0, 1],
    ['2026-06-14', 0, 0, 0],
  ])('tells apart what %s contains', (date, entries, others, periods) => {
    const day = dayOf(date);
    expect([day.entries.length, day.otherContracts.length, day.periods.length]).toEqual([
      entries,
      others,
      periods,
    ]);
  });
});
