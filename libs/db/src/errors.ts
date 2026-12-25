import { DrizzleQueryError } from 'drizzle-orm';

/**
 * Removes from an error the values of the query that failed, which can be personal or secret.
 * Drizzle adds them to the message, and PostgreSQL to the details.
 */
export function withoutQueryValues(error: unknown): unknown {
  if (!(error instanceof DrizzleQueryError)) return error;
  const { cause } = error;
  const safe = new Error(cause?.message ?? 'The query failed');
  if (cause?.stack !== undefined) safe.stack = cause.stack;
  return Object.assign(safe, cause && 'code' in cause && { code: cause.code });
}
