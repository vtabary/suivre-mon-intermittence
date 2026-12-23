import { describe, expect, it } from 'vitest';
import { civilDateSchema } from './civil-date.ts';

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
