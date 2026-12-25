import { Client } from 'pg';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openPostgresql } from './postgresql.ts';
import { createPostgresqlDatabase, testServerUrl } from './testing.ts';

describe.skipIf(!testServerUrl)('openPostgresql', () => {
  let url: string;
  let remove: () => Promise<void>;

  beforeEach(async () => {
    ({ url, remove } = await createPostgresqlDatabase(testServerUrl ?? ''));
  });
  afterEach(() => remove());

  it('creates the tables once, even when several servers start together', async () => {
    const connections = await Promise.all([url, url, url].map((one) => openPostgresql(one)));
    for (const { db, ping } of connections) {
      await ping();
      expect(await db.select().from(db.tables.user)).toEqual([]);
    }
    await Promise.all(connections.map(({ close }) => close()));
  });

  it('gives back the values that it received', async () => {
    const first = await openPostgresql(url);
    const { user, passkey, employer, contract, workEntry } = first.db.tables;
    const now = new Date('2026-12-25T10:11:12.345Z');
    const person = { id: 'u', email: 'a@example.org', role: 'member' as const, banned: true };
    await first.db.insert(user).values({ ...person, createdAt: now, updatedAt: now });
    // Highest counter that a passkey can have.
    const counter = 2 ** 32 - 1;
    const key = { id: 'p', userId: 'u', publicKey: 'k', credentialID: 'c', deviceType: 'd' };
    await first.db.insert(passkey).values({ ...key, counter, backedUp: false, createdAt: now });
    await first.db.insert(employer).values({ id: 'e', userId: 'u', name: 'Théâtre' });
    const day = '2026-12-25';
    await first.db.insert(contract).values({
      id: 'c',
      userId: 'u',
      employerId: 'e',
      annexe: '10',
      status: 'signed',
      startDate: day,
      endDate: day,
      createdAt: now,
    });
    const entry = { id: 'w', userId: 'u', contractId: 'c', date: day, basis: 'hours' as const };
    await first.db.insert(workEntry).values({ ...entry, hours: 151.67, rehearsal: true });
    await first.close();

    const { db, close } = await openPostgresql(url);
    expect(await db.select().from(user)).toMatchObject([{ ...person, createdAt: now }]);
    expect(await db.select().from(passkey)).toMatchObject([{ counter, backedUp: false }]);
    expect(await db.select().from(workEntry)).toMatchObject([{ hours: 151.67, rehearsal: true }]);
    await close();
  });

  it('recovers when the server closes its connections', async () => {
    const { ping, close } = await openPostgresql(url);
    await ping();
    const client = new Client({ connectionString: url });
    await client.connect();
    await client.query(
      `select pg_terminate_backend(pid) from pg_stat_activity
       where datname = current_database() and pid <> pg_backend_pid()`,
    );
    await client.end();
    await expect.poll(() => ping().then(() => 'ok')).toBe('ok');
    await close();
  });

  it('rejects when the database cannot be reached', async () => {
    await expect(openPostgresql('postgresql://127.0.0.1:1/smi')).rejects.toThrow();
  });
});
