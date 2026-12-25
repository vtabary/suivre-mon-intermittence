import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type DatabaseConnection } from './database.ts';
import { invitation } from './schema.ts';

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
  it('creates the file and its missing parent folders', async () => {
    const filePath = join(folder, 'nested', 'data', 'smi.sqlite');
    const connection = await openDatabase(filePath);
    await connection.ping();
    await connection.close();
    expect(existsSync(filePath)).toBe(true);
  });

  it('enables WAL mode and foreign keys', async () => {
    const { db, close } = await openDatabase(join(folder, 'smi.sqlite'));
    expect(await db.get(sql`pragma journal_mode`)).toEqual(['wal']);
    expect(await db.get(sql`pragma foreign_keys`)).toEqual([1]);
    await close();
  });

  it('applies only pending migrations and keeps existing data', async () => {
    const filePath = join(folder, 'smi.sqlite');
    const createItem = 'CREATE TABLE item (name text NOT NULL);';

    const first = await openDatabase(filePath, writeMigrations([createItem]));
    await first.db.run(sql`insert into item (name) values ('kept')`);
    await first.close();

    const migrations = writeMigrations([createItem, 'ALTER TABLE item ADD note text;']);
    const second = await openDatabase(filePath, migrations);
    expect(await second.db.all(sql`select name, note from item`)).toEqual([['kept', null]]);
    await second.close();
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

    const first = await openDatabase(filePath, writeMigrations([create]));
    await first.db.run(sql`insert into parent (id) values (1)`);
    await first.db.run(sql`insert into child (parent_id) values (1)`);
    await first.close();

    const second = await openDatabase(filePath, writeMigrations([create, rebuild]));
    expect(await second.db.all(sql`select parent_id from child`)).toEqual([[1]]);
    await second.close();
  });

  it('leaves the database unchanged when a migration fails', async () => {
    const filePath = join(folder, 'smi.sqlite');
    const broken = writeMigrations(['CREATE TABLE item (name text);', 'NOT VALID SQL;']);
    await expect(openDatabase(filePath, broken)).rejects.toThrow();

    const { db, close } = await openDatabase(filePath);
    expect(await db.all(sql`select name from sqlite_schema where name = 'item'`)).toEqual([]);
    await close();
  });
});

describe('transaction', () => {
  let connection: DatabaseConnection;

  beforeEach(async () => {
    connection = await openDatabase(join(folder, 'smi.sqlite'));
  });
  afterEach(() => connection.close());

  const row = (id: string) => ({
    id,
    tokenHash: id,
    label: '',
    createdAt: new Date(),
    expiresAt: new Date(),
  });
  const storedIds = async () =>
    (await connection.db.select().from(invitation)).map(({ id }) => id).sort();
  /** Lets the other requests progress. */
  const pause = () => new Promise((resolve) => setTimeout(resolve, 5));

  it('returns its result and keeps the changes', async () => {
    const result = await connection.db.transaction(async (tx) => {
      await tx.insert(invitation).values(row('a'));
      return tx.select({ id: invitation.id }).from(invitation);
    });
    expect(result).toEqual([{ id: 'a' }]);
    expect(await storedIds()).toEqual(['a']);
  });

  it('cancels its own changes when it fails, but not those made meanwhile', async () => {
    const failing = connection.db.transaction(async (tx) => {
      await tx.insert(invitation).values(row('cancelled'));
      await pause();
      throw new Error('failure');
    });
    const refused = expect(failing).rejects.toThrow('failure');
    await connection.db.insert(invitation).values(row('kept'));
    await refused;
    expect(await storedIds()).toEqual(['kept']);
  });

  it('hides unfinished changes from the other queries', async () => {
    const running = connection.db.transaction(async (tx) => {
      await tx.insert(invitation).values(row('a'));
      await pause();
      await tx.insert(invitation).values(row('b'));
    });
    await Promise.resolve();
    expect(await storedIds()).toEqual(['a', 'b']);
    await running;
  });

  it('runs simultaneous transactions one after the other', async () => {
    const addNext = () =>
      connection.db.transaction(async (tx) => {
        const count = (await tx.select().from(invitation)).length;
        await pause();
        await tx.insert(invitation).values(row(String(count)));
      });
    await Promise.all([addNext(), addNext(), addNext()]);
    expect(await storedIds()).toEqual(['0', '1', '2']);
  });
});
