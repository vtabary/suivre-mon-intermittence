import { describe, expect, it } from 'vitest';
import { profileSchema } from './profile.ts';

const accepts = (change: object) =>
  profileSchema.safeParse({
    birthDate: null,
    alsaceMoselle: false,
    csgRate: 'standard',
    ...change,
  }).success;

describe('profileSchema', () => {
  it.each([{}, { birthDate: '1985-02-28' }, { alsaceMoselle: true, csgRate: 'exempt' }])(
    'accepts %o',
    (change) => {
      expect(accepts(change)).toBe(true);
    },
  );

  it.each([
    { birthDate: '1985-02-29' },
    { birthDate: '1899-12-31' },
    { birthDate: '9999-01-01' },
    { birthDate: '' },
    { csgRate: 'other' },
  ])('rejects %o', (change) => {
    expect(accepts(change)).toBe(false);
  });
});
