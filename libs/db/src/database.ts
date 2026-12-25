import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Sqlite from 'better-sqlite3';
import { drizzle as drizzleSync } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import {
  drizzle,
  type AsyncRemoteCallback,
  type SqliteRemoteDatabase,
} from 'drizzle-orm/sqlite-proxy';
import { TransactionGate } from './transaction-gate.ts';
import * as schema from './schema.ts';

type AsyncDatabase = SqliteRemoteDatabase<typeof schema>;

/** What a transaction gives to run its queries. */
export type Transaction = Parameters<Parameters<AsyncDatabase['transaction']>[0]>[0];

export interface Database extends Omit<AsyncDatabase, 'transaction'> {
  /**
   * Applies all the changes, or none if the function throws. Its queries must all go through `tx`:
   * those of the database itself wait for the end of the transaction, which would never come.
   */
  transaction: <Result>(work: (tx: Transaction) => Promise<Result>) => Promise<Result>;
}

export interface DatabaseConnection {
  db: Database;
  /** Rejects when the database cannot be read. */
  ping: () => Promise<void>;
  close: () => Promise<void>;
}

// Same relative location from the sources and from the build output.
const DEFAULT_MIGRATIONS_FOLDER = fileURLToPath(new URL('../migrations', import.meta.url));

/** Gives an asynchronous interface to SQLite, whose driver is synchronous. */
function createDatabase(sqlite: Sqlite.Database): Database {
  const gate = new TransactionGate();

  const execute: AsyncRemoteCallback = (query, params: unknown[], method) => {
    const statement = sqlite.prepare(query);
    if (method === 'run') {
      statement.run(...params);
      return Promise.resolve({ rows: [] });
    }
    statement.raw();
    const rows = method === 'get' ? statement.get(...params) : statement.all(...params);
    // Drizzle expects a single row for `get`, or undefined.
    return Promise.resolve({ rows: rows as unknown[] });
  };

  // There is a single connection: without the gate, the queries of the other requests would join
  // the transaction in progress, and be cancelled with it.
  const inside = drizzle(async (...query) => execute(...query), { schema });
  const outside = drizzle((...query) => gate.pass(() => execute(...query)), { schema });
  return Object.assign(outside, {
    transaction: <Result>(work: (tx: Transaction) => Promise<Result>) =>
      gate.hold(() => inside.transaction(work, { behavior: 'immediate' })),
  });
}

/** Opens the SQLite file, creating it and its folder if needed, then applies pending migrations. */
// eslint-disable-next-line @typescript-eslint/require-await -- Failures must reject.
export async function openDatabase(
  filePath: string,
  migrationsFolder = DEFAULT_MIGRATIONS_FOLDER,
): Promise<DatabaseConnection> {
  // The database holds personal data: a folder created here is private to the server account.
  mkdirSync(dirname(filePath), { recursive: true, mode: 0o700 });
  const sqlite = new Sqlite(filePath);

  try {
    sqlite.pragma('journal_mode = WAL');
    // Rebuilding a table drops the old one, which would cascade to its children if foreign keys
    // were enforced. They cannot be switched off inside the transaction opened by the migrator.
    sqlite.pragma('foreign_keys = OFF');
    migrate(drizzleSync(sqlite), { migrationsFolder });
    sqlite.pragma('foreign_keys = ON');

    return {
      db: createDatabase(sqlite),
      // eslint-disable-next-line @typescript-eslint/require-await -- Failures must reject.
      ping: async () => {
        // Reads the file itself, unlike a constant expression such as `select 1`.
        sqlite.prepare('select count(*) from sqlite_schema').get();
      },
      close: () => {
        sqlite.close();
        return Promise.resolve();
      },
    };
  } catch (error) {
    sqlite.close();
    throw error;
  }
}
