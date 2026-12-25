import { describe, expect, it } from 'vitest';
import { neutralizedDays } from './absences.ts';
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
    expect(referencePeriod(end)).toMatchObject({ start, end });
  });

  it('starts earlier when days are neutralized', () => {
    // Example 2 of the Unédic circular 2018-04: 112 days of sickness.
    const absence = { kind: 'sickness', start: '2022-06-01', end: '2022-09-20' } as const;
    const days = neutralizedDays([absence], []);
    expect(days.size).toBe(112);
    expect(referencePeriod('2022-12-31', days).start).toBe('2021-09-11');
  });

  it('starts earlier again when the days added are neutralized too', () => {
    const days = new Set(['2026-06-01', '2025-12-31']);
    expect(referencePeriod('2026-12-31', days).start).toBe('2025-12-30');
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

  it('leaves out the neutralized days', () => {
    const neutralized = { ...period, neutralizedDays: new Set(['2023-12-30', '2024-01-01']) };
    expect(daysInPeriod('2023-12', neutralized)).toEqual({ count: 30, isWholeMonth: false });
    expect(daysInPeriod('2023-11', neutralized)).toEqual({ count: 30, isWholeMonth: true });
  });
});
