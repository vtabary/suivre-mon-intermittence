import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client, Pool } from 'pg';
import type { Database, DatabaseConnection, Transaction } from './database.ts';
import * as schema from './schema-postgresql.ts';

// Same relative location from the sources and from the build output.
const DEFAULT_MIGRATIONS_FOLDER = fileURLToPath(
  new URL('../migrations-postgresql', import.meta.url),
);

/** Rather than leaving people in front of a page that loads forever. */
const connectionTimeoutMillis = 10_000;

// Arbitrary numbers that name the locks of the application.
const migrationLock = 7_364_001;
const transactionLock = 7_364_002;

async function applyMigrations(url: string, migrationsFolder: string): Promise<void> {
  const client = new Client({ connectionString: url, connectionTimeoutMillis });
  // The query in progress fails too, and reports the problem.
  client.on('error', () => undefined);
  await client.connect();
  try {
    // Two servers started together must not apply the same migration. Released on disconnection.
    await client.query('select pg_advisory_lock($1)', [migrationLock]);
    await migrate(drizzle(client), { migrationsFolder });
  } finally {
    await client.end();
  }
}

function createDatabase(pool: Pool): Database {
  const db = drizzle(pool, { schema });
  const run = db.transaction.bind(db);
  const database = Object.assign(db, {
    tables: schema,
    transaction: <Result>(work: (tx: Transaction) => Promise<Result>) =>
      run(async (tx) => {
        // Released at the end of the transaction. The next queries see what the previous
        // transactions have changed.
        await tx.execute(sql`select pg_advisory_xact_lock(${transactionLock})`);
        return work(tx as unknown as Transaction);
      }),
  });
  // The methods in common are called in the same way, and give the same values. See `Tables`.
  return database as unknown as Database;
}

/** Connects to a PostgreSQL database, which must exist, then applies pending migrations. */
export async function openPostgresql(
  url: string,
  migrationsFolder = DEFAULT_MIGRATIONS_FOLDER,
): Promise<DatabaseConnection> {
  await applyMigrations(url, migrationsFolder);
  const pool = new Pool({ connectionString: url, connectionTimeoutMillis });
  // Without a listener, a connection lost while nobody uses it would stop the server. The pool
  // opens another one when needed, and the health check reports a database that is down.
  pool.on('error', () => undefined);
  return {
    provider: 'pg',
    db: createDatabase(pool),
    ping: async () => {
      await pool.query('select 1');
    },
    close: () => pool.end(),
  };
}
