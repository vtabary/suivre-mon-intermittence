import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseConnection, Tables } from './database.ts';
import { createTestDatabase, type TestDatabase } from './testing.ts';

describe('transaction', () => {
  let database: TestDatabase;
  let connection: DatabaseConnection;
  let invitation: Tables['invitation'];

  beforeEach(async () => {
    database = await createTestDatabase();
    ({ connection } = database);
    ({ invitation } = connection.db.tables);
  });
  afterEach(async () => {
    await connection.close();
    await database.remove();
  });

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
    // SQLite makes them wait for the end, and PostgreSQL shows what was there before.
    for (let i = 0; i < 5; i++) {
      expect(await storedIds()).not.toEqual(['a']);
    }
    await running;
    expect(await storedIds()).toEqual(['a', 'b']);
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
