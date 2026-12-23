import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from './database.ts';

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'smi-db-'));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

function writeMigrations(statements: string[]): string {
  const migrations = join(folder, 'migrations');
  mkdirSync(join(migrations, 'meta'), { recursive: true });
  const entries = statements.map((statement, idx) => {
    const tag = `000${String(idx)}_test`;
    writeFileSync(join(migrations, `${tag}.sql`), statement);
    return { idx, version: '6', when: idx + 1, tag, breakpoints: true };
  });
  writeFileSync(
    join(migrations, 'meta', '_journal.json'),
    JSON.stringify({ version: '7', dialect: 'sqlite', entries }),
  );
  return migrations;
}

describe('openDatabase', () => {
  it('creates the file and its missing parent folders', () => {
    const filePath = join(folder, 'nested', 'data', 'smi.sqlite');
    const connection = openDatabase(filePath);
    connection.ping();
    connection.close();
    expect(existsSync(filePath)).toBe(true);
  });

  it('enables WAL mode and foreign keys', () => {
    const { db, close } = openDatabase(join(folder, 'smi.sqlite'));
    expect(db.get(sql`pragma journal_mode`)).toEqual({ journal_mode: 'wal' });
    expect(db.get(sql`pragma foreign_keys`)).toEqual({ foreign_keys: 1 });
    close();
  });

  it('applies only pending migrations and keeps existing data', () => {
    const filePath = join(folder, 'smi.sqlite');
    const createItem = 'CREATE TABLE item (name text NOT NULL);';

    const first = openDatabase(filePath, writeMigrations([createItem]));
    first.db.run(sql`insert into item (name) values ('kept')`);
    first.close();

    const migrations = writeMigrations([createItem, 'ALTER TABLE item ADD note text;']);
    const second = openDatabase(filePath, migrations);
    expect(second.db.all(sql`select * from item`)).toEqual([{ name: 'kept', note: null }]);
    second.close();
  });

  it('keeps child rows when a migration rebuilds their parent table', () => {
    const filePath = join(folder, 'smi.sqlite');
    const create = `CREATE TABLE parent (id integer PRIMARY KEY);
--> statement-breakpoint
CREATE TABLE child (parent_id integer REFERENCES parent(id) ON DELETE CASCADE);`;
    const rebuild = `CREATE TABLE new_parent (id integer PRIMARY KEY, name text);
--> statement-breakpoint
INSERT INTO new_parent (id) SELECT id FROM parent;
--> statement-breakpoint
DROP TABLE parent;
--> statement-breakpoint
ALTER TABLE new_parent RENAME TO parent;`;

    const first = openDatabase(filePath, writeMigrations([create]));
    first.db.run(sql`insert into parent (id) values (1)`);
    first.db.run(sql`insert into child (parent_id) values (1)`);
    first.close();

    const second = openDatabase(filePath, writeMigrations([create, rebuild]));
    expect(second.db.all(sql`select * from child`)).toEqual([{ parent_id: 1 }]);
    second.close();
  });

  it('leaves the database unchanged when a migration fails', () => {
    const filePath = join(folder, 'smi.sqlite');
    const broken = writeMigrations(['CREATE TABLE item (name text);', 'NOT VALID SQL;']);
    expect(() => openDatabase(filePath, broken)).toThrow();

    const { db, close } = openDatabase(filePath);
    expect(db.all(sql`select name from sqlite_schema where name = 'item'`)).toEqual([]);
    close();
  });
});

describe('migration to Better Auth', () => {
  /** Copies the first migrations of the application, as they were in an older version. */
  function copyMigrations(count: number): string {
    const migrations = join(folder, 'older');
    cpSync(fileURLToPath(new URL('../migrations', import.meta.url)), migrations, {
      recursive: true,
    });
    const journalPath = join(migrations, 'meta', '_journal.json');
    const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: unknown[] };
    journal.entries = journal.entries.slice(0, count);
    writeFileSync(journalPath, JSON.stringify(journal));
    return migrations;
  }

  it('keeps the accounts, their passwords and the invitations, and closes the sessions', () => {
    const filePath = join(folder, 'smi.sqlite');
    const older = openDatabase(filePath, copyMigrations(3));
    older.db.run(sql`insert into user (id, email, password_hash, role, created_at, disabled)
      values ('a', 'admin@example.org', 'hash a', 'admin', 1000, 0),
             ('b', 'member@example.org', 'hash b', 'member', 2000, 1)`);
    older.db.run(sql`insert into session
      (id, token_hash, user_id, created_at, last_seen_at, expires_at)
      values ('s', 'hash', 'a', 1000, 1000, 9000)`);
    older.db.run(sql`insert into invitation (id, token_hash, label, created_at, expires_at)
      values ('i', 'hash', 'Camille', 1000, 9000)`);
    older.close();

    const { db, close } = openDatabase(filePath);
    expect(
      db.all(sql`select u.id, email, role, banned, u.created_at, password, provider_id, account_id
        from user u join account a on a.user_id = u.id order by u.id`),
    ).toEqual([
      {
        id: 'a',
        email: 'admin@example.org',
        role: 'admin',
        banned: 0,
        created_at: 1000,
        password: 'hash a',
        provider_id: 'credential',
        account_id: 'a',
      },
      {
        id: 'b',
        email: 'member@example.org',
        role: 'member',
        banned: 1,
        created_at: 2000,
        password: 'hash b',
        provider_id: 'credential',
        account_id: 'b',
      },
    ]);
    expect(db.all(sql`select id from session`)).toEqual([]);
    expect(db.all(sql`select id from invitation`)).toEqual([{ id: 'i' }]);
    expect(db.all(sql`pragma foreign_key_check`)).toEqual([]);
    close();
  });
});
