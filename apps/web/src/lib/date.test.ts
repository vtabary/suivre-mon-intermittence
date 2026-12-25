import { describe, expect, it } from 'vitest';
import { completeTypedDate, readTypedDate, toCivilDate, toLocalDate, writeDate } from './date';

describe('toCivilDate', () => {
  it.each(['2026-01-01', '2026-03-29', '2026-12-31', '2028-02-29'])('reads %s back', (date) => {
    expect(toCivilDate(toLocalDate(date))).toBe(date);
  });

  it('keeps the day of the device until midnight', () => {
    expect(toCivilDate(new Date(2026, 5, 1, 23, 59))).toBe('2026-06-01');
  });
});

describe('readTypedDate', () => {
  it.each(['', '01/06', '01/06/202', '31/06/2026', '2026-06-01'])('refuses "%s"', (text) => {
    expect(readTypedDate(text)).toBe('');
  });

  it.each(['01/06/2026', '1/6/2026'])('reads %s', (text) => {
    expect(readTypedDate(text)).toBe('2026-06-01');
  });

  it('reads back what is written', () => {
    expect(readTypedDate(writeDate('2026-12-31'))).toBe('2026-12-31');
    expect(writeDate('')).toBe('');
  });
});

describe('completeTypedDate', () => {
  it.each([
    ['01', '01'],
    ['010', '01/0'],
    ['01/', '01/'],
    ['01/062', '01/06/2'],
    ['01062026', '01/06/2026'],
    ['1/6/2026', '1/6/2026'],
    ['01.06.2026', '01/06/2026'],
    ['2026-06-01', '01/06/2026'],
  ])('turns %s into %s', (typed, completed) => {
    expect(completeTypedDate(typed)).toBe(completed);
  });
});
