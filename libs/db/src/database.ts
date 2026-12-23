import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Sqlite from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as schema from './schema.ts';

export type Database = BetterSQLite3Database<typeof schema>;

export interface DatabaseConnection {
  db: Database;
  /** Throws when the database cannot be read. */
  ping: () => void;
  close: () => void;
}

// Same relative location from the sources and from the build output.
const DEFAULT_MIGRATIONS_FOLDER = fileURLToPath(new URL('../migrations', import.meta.url));

/** Opens the SQLite file, creating it and its folder if needed, then applies pending migrations. */
export function openDatabase(
  filePath: string,
  migrationsFolder = DEFAULT_MIGRATIONS_FOLDER,
): DatabaseConnection {
  // The database holds personal data: a folder created here is private to the server account.
  mkdirSync(dirname(filePath), { recursive: true, mode: 0o700 });
  const sqlite = new Sqlite(filePath);

  try {
    sqlite.pragma('journal_mode = WAL');
    // Rebuilding a table drops the old one, which would cascade to its children if foreign keys
    // were enforced. They cannot be switched off inside the transaction opened by the migrator.
    sqlite.pragma('foreign_keys = OFF');
    const db = drizzle(sqlite, { schema });
    migrate(db, { migrationsFolder });
    sqlite.pragma('foreign_keys = ON');

    return {
      db,
      ping: () => {
        // Reads the file itself, unlike a constant expression such as `select 1`.
        sqlite.prepare('select count(*) from sqlite_schema').get();
      },
      close: () => {
        sqlite.close();
      },
    };
  } catch (error) {
    sqlite.close();
    throw error;
  }
}
