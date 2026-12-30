import type { Contract } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import { describeLate, listUpcoming, shortenPeriod } from './home';

const contract = (id: string, dates: string[], grossCents: number | null = 10_000): Contract => ({
  id,
  employerId: id,
  label: '',
  annexe: '10',
  status: 'signed',
  startDate: dates[0] ?? '',
  endDate: dates.at(-1) ?? '',
  createdAt: '2026-06-01T10:00:00.000Z',
  entries: dates.map((date) => ({
    id: `${id}-${date}`,
    date,
    basis: 'day',
    hours: null,
    rehearsal: false,
    grossCents,
    paidOn: null,
  })),
});

describe('listUpcoming', () => {
  it('keeps the dates that are not over, the soonest first', () => {
    const contracts = [
      contract('c', ['2026-08-01']),
      contract('b', ['2026-07-04', '2026-07-05']),
      contract('a', ['2026-06-09', '2026-06-10', '2026-06-12']),
      contract('past', ['2026-06-09']),
    ];
    const found = listUpcoming(contracts, '2026-06-10', 2);
    expect(found.map((one) => [one.contract.id, one.first, one.last, one.entries.length])).toEqual([
      ['a', '2026-06-10', '2026-06-12', 2],
      ['b', '2026-07-04', '2026-07-05', 2],
    ]);
  });
});

describe('shortenPeriod', () => {
  it('names the months only once', () => {
    expect(shortenPeriod('2026-12-29', '2026-12-29')).toEqual({ days: '29', months: 'décembre' });
    expect(shortenPeriod('2026-12-29', '2026-12-31')).toEqual({
      days: '29–31',
      months: 'décembre',
    });
    expect(shortenPeriod('2026-12-30', '2027-01-02')).toEqual({
      days: '30–2',
      months: 'déc.–janv.',
    });
  });
});

describe('describeLate', () => {
  const employers = ['a', 'b'].map((id) => ({ id, name: id, siret: null }));
  const describeAt = (contracts: Contract[]) => {
    const late = describeLate(contracts, employers, '2026-06-10');
    return late && [late.title.replace(/\s/g, ' '), late.detail];
  };

  it('ignores the contracts that are not over', () => {
    expect(describeAt([contract('a', ['2026-06-09', '2026-06-10'])])).toBeUndefined();
  });

  it('sums up what is due, and reports the unknown amounts', () => {
    const paid = contract('a', ['2026-06-01', '2026-06-02']);
    expect(describeAt([paid])).toEqual([
      '200,00 € brut à réclamer',
      '2 dates passées, 1 employeur',
    ]);
    const unknown = contract('b', ['2026-06-03'], null);
    expect(describeAt([paid, unknown])).toEqual([
      '200,00 € brut à réclamer',
      '3 dates passées, 2 employeurs, 1 brut à compléter',
    ]);
    expect(describeAt([unknown])?.[0]).toBe('1 date à payer');
  });
});
