import { DrizzleQueryError } from 'drizzle-orm';
import { expect, it } from 'vitest';
import { withoutQueryValues } from './errors.ts';

const query = 'insert into "user" ("email") values (?)';

it('removes the values of a query that failed, and keeps its cause', () => {
  const cause = Object.assign(new Error('UNIQUE constraint failed'), {
    code: 'SQLITE_CONSTRAINT',
    detail: 'Key (email)=(camille@example.org) already exists.',
  });
  const error = new DrizzleQueryError(query, ['camille@example.org'], cause);
  expect(error.message).toContain('camille@example.org');

  const safe = withoutQueryValues(error) as Error;
  expect(safe).toMatchObject({ message: cause.message, code: cause.code, stack: cause.stack });
  expect(JSON.stringify(safe, Object.getOwnPropertyNames(safe))).not.toContain('camille');
});

it('does not repeat the query when its cause is unknown', () => {
  const safe = withoutQueryValues(new DrizzleQueryError(query, ['camille@example.org']));
  expect(safe).toMatchObject({ message: 'The query failed' });
  expect(safe).not.toHaveProperty('code');
});

it('leaves the other errors as they are', () => {
  const error = new Error('Something else');
  expect(withoutQueryValues(error)).toBe(error);
});
