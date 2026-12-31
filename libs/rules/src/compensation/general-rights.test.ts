import { describe, expect, it } from 'vitest';
import { estimateGeneralEnd, generalRightsEnd, remainingGeneralDays } from './general-rights.ts';

describe('generalRightsEnd', () => {
  it.each([
    ['2026-12-31', 204, '2027-07-24'],
    ['2026-12-31', 0, '2026-12-31'],
    ['2026-12-10', 5, '2026-12-15'],
    // A month pays 30 days, even with 31 or 28 days.
    ['2026-12-31', 30, '2027-01-30'],
    ['2026-12-31', 31, '2027-02-01'],
    ['2027-01-31', 30, '2027-02-28'],
    ['2027-01-31', 31, '2027-03-01'],
    ['2026-12-30', 1, '2027-01-01'],
  ])('from %s with %i days is %s', (day, remainingDays, end) => {
    expect(generalRightsEnd(day, remainingDays)).toBe(end);
  });
});

describe('estimateGeneralEnd', () => {
  const wage = (date: string, grossCents: number | null) => ({ date, grossCents });

  it('converts the wages of a month into days', () => {
    // Example 1 of sheet 7: 2 100 € leave 4 days of 57 € out of 30.
    expect(estimateGeneralEnd('2026-12-31', 34, 5700, [wage('2027-01-15', 210_000)])).toEqual({
      end: '2027-02-28',
      unpaidDays: 26,
      missingCount: 0,
    });
  });

  it('adds up the wages of the same month, and starts again the next one', () => {
    // 1 000 € take 700 € off, or 7 days of 100 €. Rounded apart, the halves would take 8.
    const wages = [wage('2027-01-05', 50_000), wage('2027-01-06', 50_000)];
    const { unpaidDays, end } = estimateGeneralEnd('2026-12-31', 60, 10_000, wages);
    expect(unpaidDays).toBe(7);
    expect(end).toBe('2027-03-07');
  });

  it('pays nothing in a month whose wages are too high', () => {
    const wages = [wage('2027-01-05', 1_000_000)];
    expect(estimateGeneralEnd('2026-12-31', 10, 5000, wages)).toMatchObject({
      end: '2027-02-10',
      unpaidDays: 30,
    });
  });

  it('leaves out the work before the days were counted, and after the end', () => {
    const wages = [wage('2026-12-31', 100_000), wage('2027-01-11', 100_000)];
    expect(estimateGeneralEnd('2026-12-31', 10, 5000, wages)).toMatchObject({
      end: '2027-01-10',
      unpaidDays: 0,
    });
    // This one comes before the end, which it postpones beyond the other.
    const more = [...wages, wage('2027-01-10', 10_000)];
    expect(estimateGeneralEnd('2026-12-31', 10, 5000, more)).toMatchObject({
      end: '2027-01-25',
      unpaidDays: 15,
    });
  });

  it('tells how many amounts are unknown until the end', () => {
    const wages = [wage('2026-12-30', null), wage('2027-01-05', null), wage('2027-05-05', null)];
    expect(estimateGeneralEnd('2026-12-31', 40, 5000, wages)).toEqual({
      end: '2027-02-10',
      unpaidDays: 0,
      missingCount: 1,
    });
  });
});

describe('remainingGeneralDays', () => {
  const wages = [
    { date: '2026-12-31', grossCents: 100_000 },
    { date: '2027-01-15', grossCents: 100_000 },
    { date: '2027-02-10', grossCents: null },
  ];
  const left = (until: string, days = 204) =>
    remainingGeneralDays(until, '2026-12-31', days, 10_000, wages);

  it.each([
    // Nothing is over yet.
    ['2026-12-31', 204],
    ['2026-11-30', 204],
    ['2027-01-10', 194],
    // 1 000 € take 7 days off those paid.
    ['2027-01-20', 191],
    ['2027-01-30', 181],
    ['2027-01-31', 181],
    ['2027-02-27', 154],
    // The whole month pays 30 days.
    ['2027-02-28', 151],
  ])('on %s is %i', (until, days) => {
    expect(left(until)).toBe(days);
  });

  it('is nothing on the last day of the rights, and not before', () => {
    for (const days of [5, 23, 24, 50, 53, 54, 100]) {
      const { end } = estimateGeneralEnd('2026-12-31', days, 10_000, wages);
      expect(left(end, days)).toBe(0);
      expect(left('2027-12-31', days)).toBe(0);
    }
    expect(left('2027-01-11', 12)).toBe(1);
  });
});
