import { describe, expect, it } from 'vitest';
import { daysInPeriod, referencePeriod } from './reference-period.ts';

describe('referencePeriod', () => {
  it.each([
    // Example of the France Travail guide.
    ['2023-02-10', '2022-02-11'],
    ['2026-12-31', '2026-01-01'],
    // Still 365 days with a 29 February inside, or at either end.
    ['2024-03-10', '2023-03-12'],
    ['2024-02-29', '2023-03-02'],
    ['2025-02-27', '2024-02-29'],
  ])('ends on %s and starts on %s', (end, start) => {
    expect(referencePeriod(end)).toEqual({ start, end });
  });
});

describe('daysInPeriod', () => {
  const period = { start: '2023-03-12', end: '2024-03-10' };

  it.each([
    ['2023-02', 0, false],
    ['2023-03', 20, false],
    ['2023-12', 31, true],
    ['2024-02', 29, true],
    ['2024-03', 10, false],
    ['2024-04', 0, false],
  ])('counts the days of %s', (month, count, isWholeMonth) => {
    expect(daysInPeriod(month, period)).toEqual({ count, isWholeMonth });
  });

  it('counts a period inside a single month', () => {
    const inside = { start: '2026-06-05', end: '2026-06-09' };
    expect(daysInPeriod('2026-06', inside)).toEqual({ count: 5, isWholeMonth: false });
  });
});
