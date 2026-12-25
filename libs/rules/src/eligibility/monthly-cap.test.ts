import { describe, expect, it } from 'vitest';
import { monthlyCap } from './monthly-cap.ts';

const until = (end: string) => ({ start: '2025-12-01', end });

describe('monthlyCap', () => {
  it('limits a whole month', () => {
    const period = until('2026-06-30');
    expect(monthlyCap(8, '2026-06', period, 1)).toBe(208);
    expect(monthlyCap(8, '2026-06', period, 2)).toBe(250);
    expect(monthlyCap(10, '2026-06', period, 1)).toBe(28 * 12);
    expect(monthlyCap(10, '2026-06', period, 2)).toBe(28 * 12);
  });

  it.each([
    // Illustrations of the Unédic circular 2018-04.
    [15, 150],
    [25, 250],
  ])('prorates the hours of annexe 8 over %i days', (days, hours) => {
    expect(monthlyCap(8, '2026-06', until(`2026-06-${String(days)}`), 1)).toBe(hours);
  });

  it('prorates the cap of several employers', () => {
    expect(monthlyCap(8, '2026-06', until('2026-06-13'), 2)).toBeCloseTo(156.25);
  });

  it.each([
    // Examples of the Unédic circulars 2016-25 (5 days) and 2018-04 (10 days).
    ['05', 7],
    ['10', 13],
    // Never more than in a whole month.
    ['20', 27],
    ['21', 28],
    ['25', 28],
  ])('prorates the cachets of annexe 10 until day %s', (day, cachets) => {
    expect(monthlyCap(10, '2026-11', until(`2026-11-${day}`), 1)).toBe(cachets * 12);
  });
});
