import { describe, expect, it } from 'vitest';
import { creditedHours } from './credited-hours.ts';

describe('creditedHours', () => {
  it('credits 12 hours for an annexe 10 cachet paid by the day', () => {
    expect(creditedHours({ annexe: 10, basis: 'day' })).toBe(12);
  });

  it.each([8, 10] as const)('credits the declared hours in annexe %i', (annexe) => {
    expect(creditedHours({ annexe, basis: 'hours', hours: 4 })).toBe(4);
  });

  it('does not accept a daily basis in annexe 8', () => {
    // @ts-expect-error annexe 8 work must be declared in hours
    creditedHours({ annexe: 8, basis: 'day' });
  });
});
