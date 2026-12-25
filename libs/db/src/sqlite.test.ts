import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Sqlite from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openSqlite } from './sqlite.ts';

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'smi-db-'));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

/** Runs a statement on the file, without the application. */
function run(filePath: string, statement: string): unknown[] {
  const sqlite = new Sqlite(filePath);
  try {
    const prepared = sqlite.prepare(statement);
    return prepared.reader ? prepared.all() : [prepared.run()];
  } finally {
    sqlite.close();
  }
}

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

describe('openSqlite', () => {
  it('creates the file and its missing parent folders', async () => {
    const filePath = join(folder, 'nested', 'data', 'smi.sqlite');
    const connection = await openSqlite(filePath);
    await connection.ping();
    await connection.close();
    expect(existsSync(filePath)).toBe(true);
  });

  it('enables WAL mode and foreign keys', async () => {
    const filePath = join(folder, 'smi.sqlite');
    const { db, close } = await openSqlite(filePath);
    const orphan = { id: 'a', userId: 'unknown', name: '' };
    await expect(db.insert(db.tables.employer).values(orphan)).rejects.toThrow();
    await close();
    expect(run(filePath, 'pragma journal_mode')).toEqual([{ journal_mode: 'wal' }]);
  });

  it('applies only pending migrations and keeps existing data', async () => {
    const filePath = join(folder, 'smi.sqlite');
    const createItem = 'CREATE TABLE item (name text NOT NULL);';

    const first = await openSqlite(filePath, writeMigrations([createItem]));
    await first.close();
    run(filePath, "insert into item (name) values ('kept')");

    const migrations = writeMigrations([createItem, 'ALTER TABLE item ADD note text;']);
    const second = await openSqlite(filePath, migrations);
    await second.close();
    expect(run(filePath, 'select * from item')).toEqual([{ name: 'kept', note: null }]);
  });

  it('keeps child rows when a migration rebuilds their parent table', async () => {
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

    const first = await openSqlite(filePath, writeMigrations([create]));
    await first.close();
    run(filePath, 'insert into parent (id) values (1)');
    run(filePath, 'insert into child (parent_id) values (1)');

    const second = await openSqlite(filePath, writeMigrations([create, rebuild]));
    await second.close();
    expect(run(filePath, 'select * from child')).toEqual([{ parent_id: 1 }]);
  });

  it('leaves the database unchanged when a migration fails', async () => {
    const filePath = join(folder, 'smi.sqlite');
    const broken = writeMigrations(['CREATE TABLE item (name text);', 'NOT VALID SQL;']);
    await expect(openSqlite(filePath, broken)).rejects.toThrow();

    const { close } = await openSqlite(filePath);
    await close();
    expect(run(filePath, "select name from sqlite_schema where name = 'item'")).toEqual([]);
  });
});
