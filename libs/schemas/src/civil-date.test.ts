import { describe, expect, it } from 'vitest';
import { civilDateSchema, countDays } from './civil-date.ts';

describe('civilDateSchema', () => {
  it.each(['2026-12-31', '2028-02-29'])('accepts %s', (value) => {
    expect(civilDateSchema.parse(value)).toBe(value);
  });

  it.each(['2026-02-29', '2026-13-01', '31/12/2026', '2026-12-31T10:00:00Z', ''])(
    'rejects "%s"',
    (value) => {
      expect(civilDateSchema.safeParse(value).success).toBe(false);
    },
  );
});

describe('countDays', () => {
  it.each([
    ['2026-06-01', '2026-06-01', 1],
    ['2028-02-28', '2028-03-01', 3],
    // The clocks change during both periods.
    ['2026-03-28', '2026-03-30', 3],
    ['2026-10-24', '2026-10-26', 3],
  ])('from %s to %s', (first, last, days) => {
    expect(countDays(first, last)).toBe(days);
  });
});
