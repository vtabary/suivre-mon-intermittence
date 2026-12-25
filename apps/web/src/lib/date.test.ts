import { describe, expect, it } from 'vitest';
import { toCivilDate, toLocalDate } from './date';

describe('toCivilDate', () => {
  it.each(['2026-01-01', '2026-03-29', '2026-12-31', '2028-02-29'])('reads %s back', (date) => {
    expect(toCivilDate(toLocalDate(date))).toBe(date);
  });

  it('keeps the day of the device until midnight', () => {
    expect(toCivilDate(new Date(2026, 5, 1, 23, 59))).toBe('2026-06-01');
  });
});
