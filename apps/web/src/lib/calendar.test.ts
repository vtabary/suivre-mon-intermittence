import type { Contract, CreditedPeriod } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import { listEntries } from '@/lib/payments';
import {
  addMonths,
  addYears,
  indexDays,
  listBars,
  listOfMonth,
  listWeeks,
  readMonth,
  readYear,
} from './calendar';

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

describe('listBars', () => {
  const work = (id: string, startDate: string, endDate: string, dates: string[]): Contract => ({
    id,
    employerId: 'a',
    label: '',
    annexe: '10',
    status: 'signed',
    startDate,
    endDate,
    createdAt: '2026-06-01T10:00:00.000Z',
    entries: dates.map((date) => ({
      id: `${id}-${date}`,
      date,
      basis: 'day',
      hours: null,
      rehearsal: false,
      grossCents: null,
      paidOn: null,
    })),
  });
  // From Monday the 8th to Sunday the 14th.
  const week = listWeeks('2026-06')[1] ?? [];
  const bars = (contracts: Contract[], today: string, periods: CreditedPeriod[] = []) =>
    listBars(week, indexDays(contracts, listEntries(contracts, today), periods), today).map(
      ({ source, lane, start, span, done, entries }) =>
        [source.id, lane, start, span, done, entries.length] as const,
    );

  it('joins the days of a contract, and stops at the end of the week', () => {
    const contract = work('c', '2026-06-13', '2026-06-16', ['2026-06-13', '2026-06-14']);
    expect(bars([contract], '2026-07-01')).toEqual([['c', 0, 5, 2, true, 2]]);
  });

  it('counts a day once, whatever the number of its entries', () => {
    const contract = work('c', '2026-06-09', '2026-06-09', ['2026-06-09', '2026-06-09']);
    expect(bars([contract], '2026-07-01')).toEqual([['c', 0, 1, 1, true, 2]]);
  });

  it('separates the days over from the others, and those without any entry', () => {
    const contract = work('c', '2026-06-08', '2026-06-11', [
      '2026-06-08',
      '2026-06-09',
      '2026-06-10',
    ]);
    expect(bars([contract], '2026-06-09')).toEqual([
      ['c', 0, 0, 1, true, 1],
      ['c', 0, 1, 2, false, 2],
      ['c', 0, 3, 1, false, 0],
    ]);
  });

  it('puts what overlaps on separate lanes, then uses them again', () => {
    const contracts = [
      work('a', '2026-06-08', '2026-06-10', ['2026-06-08']),
      work('b', '2026-06-09', '2026-06-12', ['2026-06-09']),
      work('c', '2026-06-11', '2026-06-11', ['2026-06-11']),
    ];
    const period: CreditedPeriod = {
      id: 'p',
      kind: 'sickness',
      startDate: '2026-06-11',
      endDate: '2026-06-20',
      hours: null,
    };
    const found = bars(contracts, '2026-07-01', [period]);
    expect(new Map(found.map(([id, lane]) => [id, lane]))).toEqual(
      new Map([
        ['a', 0],
        ['b', 1],
        ['c', 0],
        ['p', 2],
      ]),
    );
    expect(found.find(([id]) => id === 'p')).toEqual(['p', 2, 3, 4, true, 0]);
  });
});

describe('listOfMonth', () => {
  it('keeps what has a day in the month, sorted by start', () => {
    const items = [
      { startDate: '2026-06-30', endDate: '2026-07-02' },
      { startDate: '2026-05-01', endDate: '2026-08-31' },
      { startDate: '2026-08-01', endDate: '2026-08-01' },
      { startDate: '2026-06-01', endDate: '2026-06-30' },
    ];
    expect(listOfMonth(items, '2026-07')).toEqual([items[1], items[0]]);
  });
});
