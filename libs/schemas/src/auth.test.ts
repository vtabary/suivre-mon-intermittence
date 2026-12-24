import { describe, expect, it } from 'vitest';
import { emailSchema } from './auth.ts';

describe('emailSchema', () => {
  it('ignores the case and the surrounding spaces', () => {
    expect(emailSchema.parse('  Camille@Example.ORG ')).toBe('camille@example.org');
  });

  it.each(['', 'camille', 'camille@', '@example.org'])('rejects "%s"', (value) => {
    expect(emailSchema.safeParse(value).success).toBe(false);
  });
});
