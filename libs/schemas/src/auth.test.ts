import { describe, expect, it } from 'vitest';
import { emailSchema, setupRequestSchema, signInRequestSchema } from './auth.ts';

describe('emailSchema', () => {
  it('ignores the case and the surrounding spaces', () => {
    expect(emailSchema.parse('  Camille@Example.ORG ')).toBe('camille@example.org');
  });

  it.each(['', 'camille', 'camille@', '@example.org'])('rejects "%s"', (value) => {
    expect(emailSchema.safeParse(value).success).toBe(false);
  });
});

describe('passwords', () => {
  const email = 'camille@example.org';

  it.each([
    [11, false],
    [12, true],
    [200, true],
    [201, false],
  ])('a new one of %i characters is accepted: %s', (length, accepted) => {
    const result = setupRequestSchema.safeParse({ email, password: 'x'.repeat(length) });
    expect(result.success).toBe(accepted);
  });

  it('keeps spaces, which are part of the password', () => {
    expect(signInRequestSchema.parse({ email, password: ' a b ' }).password).toBe(' a b ');
  });
});
