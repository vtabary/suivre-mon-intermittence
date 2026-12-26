import { describe, expect, it } from 'vitest';
import { teachingCap, trainingCap, trainingHours } from './learning.ts';

const period = { start: '2026-01-01', end: '2026-12-31' };

describe('teachingCap', () => {
  it.each([
    [null, 70],
    ['1977-01-01', 70],
    // The fiftieth birthday is the last day of the period.
    ['1976-12-31', 120],
    ['1960-06-01', 120],
  ])('for a birth on %s is %i hours', (birthDate, cap) => {
    expect(teachingCap(birthDate, period)).toBe(cap);
  });
});

describe('trainingHours', () => {
  it.each([
    [507, 338],
    [549, 366],
    [591, 394],
    // Catch-up clause.
    [338, 226],
  ])('when %i hours are required, can bring %i of them', (required, cap) => {
    expect(trainingCap(required)).toBe(cap);
  });

  it.each([
    ['2026-03-01', '2026-03-10', 100],
    ['2025-12-29', '2026-01-07', 70],
    ['2026-12-31', '2027-01-09', 10],
    ['2025-12-01', '2025-12-31', 0],
  ])('from %s to %s are spread over the days', (start, end, expected) => {
    expect(trainingHours([{ start, end, hours: 100 }], period)).toBeCloseTo(expected);
  });
});
