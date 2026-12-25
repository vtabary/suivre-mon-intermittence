import type { SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy';
import type * as schema from './schema.ts';

/**
 * Tables of the database in use. Those of PostgreSQL are given the types of SQLite: their columns
 * have the same names and hold the same values, which a test checks.
 */
export type Tables = typeof schema;

type AsyncDatabase = SqliteRemoteDatabase<Tables>;

/** What a transaction gives to run its queries. */
export type Transaction = Parameters<Parameters<AsyncDatabase['transaction']>[0]>[0];

/** Only what SQLite and PostgreSQL have in common. A query is run by waiting for it. */
export interface Database extends Pick<
  AsyncDatabase,
  'select' | 'selectDistinct' | 'insert' | 'update' | 'delete'
> {
  tables: Tables;
  /**
   * Applies all the changes, or none if the function throws. Transactions run one after the other:
   * what one of them checks stays true until its end.
   *
   * Its queries must all go through `tx`. With SQLite, those of the database itself wait for the
   * end of the transaction, which would never come. With PostgreSQL, they are not part of it.
   */
  transaction: <Result>(work: (tx: Transaction) => Promise<Result>) => Promise<Result>;
}

export interface DatabaseConnection {
  /** Name that Better Auth gives to the kind of database. */
  provider: 'sqlite' | 'pg';
  db: Database;
  /** Rejects when the database cannot be read. */
  ping: () => Promise<void>;
  close: () => Promise<void>;
}
