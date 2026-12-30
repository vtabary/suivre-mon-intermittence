import type { WorkEntry } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import {
  changeTerms,
  emptyTerms,
  followDays,
  newEntry,
  readEntries,
  toggleDay,
} from '@/lib/contract-draft';

const cachet = (id: string, date: string, grossCents: number | null = 15_000): WorkEntry => ({
  id,
  date,
  basis: 'day',
  hours: null,
  rehearsal: false,
  grossCents,
  paidOn: null,
});
const daysOf = (entries: { date: string }[]) => entries.map(({ date }) => date);

describe('readEntries', () => {
  it('sets apart what differs from most dates', () => {
    const { terms, entries } = readEntries([
      cachet('a', '2026-06-01', null),
      cachet('b', '2026-06-02'),
      cachet('c', '2026-06-03'),
    ]);
    expect(terms.gross).toBe('150');
    expect(entries.map(({ isApart }) => isApart)).toEqual([true, false, false]);
  });
});

describe('changeTerms', () => {
  it('leaves the dates that are set apart', () => {
    const entries = [
      newEntry('2026-06-01', emptyTerms),
      newEntry('2026-06-02', { ...emptyTerms, gross: '200' }, true),
    ];
    const changed = changeTerms(entries, { ...emptyTerms, gross: '150' });
    expect(changed.map(({ gross }) => gross)).toEqual(['150', '200']);
  });
});

describe('toggleDay', () => {
  const { entries } = readEntries([
    cachet('a', '2026-06-01'),
    cachet('b', '2026-06-01'),
    cachet('c', '2026-06-05'),
  ]);

  it('adds a day in order', () => {
    const changed = toggleDay(entries, '2026-06-03', emptyTerms, entries);
    expect(daysOf(changed)).toEqual(['2026-06-01', '2026-06-01', '2026-06-03', '2026-06-05']);
  });

  it('finds the saved entries of a day that comes back, with the current terms', () => {
    const without = toggleDay(entries, '2026-06-01', emptyTerms, entries);
    expect(daysOf(without)).toEqual(['2026-06-05']);
    const back = toggleDay(without, '2026-06-01', { ...emptyTerms, gross: '99' }, entries);
    expect(back.map(({ id, gross }) => [id, gross])).toEqual([
      ['a', '99'],
      ['b', '99'],
      ['c', '150'],
    ]);
  });
});

describe('followDays', () => {
  const days = (...dates: string[]) => dates.map((date) => newEntry(date, emptyTerms));

  it.each([
    ['fills unknown bounds', ['', ''], [], ['2026-06-05'], ['2026-06-05', '2026-06-05']],
    [
      'follows the first and last days',
      ['2026-06-05', '2026-06-09'],
      ['2026-06-05', '2026-06-09'],
      ['2026-06-07'],
      ['2026-06-07', '2026-06-07'],
    ],
    [
      'keeps a longer contract',
      ['2026-06-01', '2026-06-30'],
      ['2026-06-05'],
      ['2026-06-07'],
      ['2026-06-01', '2026-06-30'],
    ],
    [
      'lengthens the contract to reach a day',
      ['2026-06-01', '2026-06-30'],
      ['2026-06-05'],
      ['2026-05-30', '2026-06-05', '2026-07-02'],
      ['2026-05-30', '2026-07-02'],
    ],
  ])('%s', (_, [startDate = '', endDate = ''], before, after, expected) => {
    const bounds = followDays({ startDate, endDate }, days(...before), days(...after));
    expect([bounds.startDate, bounds.endDate]).toEqual(expected);
  });
});
