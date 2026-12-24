import { describe, expect, it } from 'vitest';
import { employerRequestSchema, siretSchema } from './employer.ts';

describe('siretSchema', () => {
  it.each(['73282932000074', ' 732 829 320 00074 ', '732\u00a0829\u202f320 00074'])(
    'reads "%s"',
    (value) => {
      expect(siretSchema.parse(value)).toBe('73282932000074');
    },
  );

  it('accepts the establishments of La Poste, whose key is different', () => {
    expect(siretSchema.safeParse('35600000000001').success).toBe(true);
  });

  it.each(['73282932000075', '37282932000074', '732829320', '732829320000740', 'abc', ''])(
    'rejects "%s"',
    (value) => {
      expect(siretSchema.safeParse(value).success).toBe(false);
    },
  );
});

describe('employerRequestSchema', () => {
  it('trims the name, which is required', () => {
    expect(employerRequestSchema.parse({ name: ' Théâtre ', siret: null }).name).toBe('Théâtre');
    expect(employerRequestSchema.safeParse({ name: '  ', siret: null }).success).toBe(false);
  });
});
