import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from 'pg';
import type { DatabaseConnection } from './database.ts';
import { openPostgresql } from './postgresql.ts';
import { openSqlite } from './sqlite.ts';

/**
 * Server on which the tests create their databases, with an account that is allowed to do so.
 * Without it, they use SQLite.
 */
export const testServerUrl = process.env['TEST_DATABASE_URL'];

export interface TestDatabase {
  connection: DatabaseConnection;
  /** Deletes the database, once its connection is closed. */
  remove: () => Promise<void>;
}

async function administrate(serverUrl: string, statement: string): Promise<void> {
  const client = new Client({ connectionString: serverUrl });
  await client.connect();
  try {
    await client.query(statement);
  } finally {
    await client.end();
  }
}

/** Creates an empty database on the server of the tests. */
export async function createPostgresqlDatabase(
  serverUrl: string,
): Promise<{ url: string; remove: () => Promise<void> }> {
  const name = `smi_test_${randomUUID().replaceAll('-', '')}`;
  await administrate(serverUrl, `create database ${name}`);
  const url = new URL(serverUrl);
  url.pathname = `/${name}`;
  return {
    url: url.href,
    remove: () => administrate(serverUrl, `drop database ${name} with (force)`),
  };
}

/** Opens a new database with all its tables. */
export async function createTestDatabase(): Promise<TestDatabase> {
  if (testServerUrl) {
    const { url, remove } = await createPostgresqlDatabase(testServerUrl);
    return { connection: await openPostgresql(url), remove };
  }
  const folder = mkdtempSync(join(tmpdir(), 'smi-test-'));
  return {
    connection: await openSqlite(join(folder, 'smi.sqlite')),
    remove: () => {
      rmSync(folder, { recursive: true, force: true });
      return Promise.resolve();
    },
  };
}
