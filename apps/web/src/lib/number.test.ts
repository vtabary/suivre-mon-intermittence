import { describe, expect, it } from 'vitest';
import { formatCents, formatDecimal, parseDecimal } from '@/lib/number';

describe('parseDecimal', () => {
  it.each([
    ['8', 8],
    ['7,5', 7.5],
    ['7.25', 7.25],
    [' 1 234,56 ', 1234.56],
  ])('reads "%s"', (text, value) => {
    expect(parseDecimal(text)).toBe(value);
  });

  it.each(['', '-1', '7h30', '1,234', '1e3', ','])('refuses "%s"', (text) => {
    expect(parseDecimal(text)).toBeNaN();
  });

  it('reads the values that the application writes', () => {
    expect(parseDecimal(formatDecimal(1234.56))).toBe(1234.56);
  });
});

describe('formatCents', () => {
  it('writes euros', () => {
    expect(formatCents(123_450).replace(/\s/g, ' ')).toBe('1 234,50 €');
  });
});
