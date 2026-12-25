import { createTestDatabase, type TestDatabase } from '@smi/db/testing';
import { healthSchema } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app.ts';
import { secret } from '../test-server.ts';

let database: TestDatabase;

beforeEach(async () => {
  database = await createTestDatabase();
});
afterEach(() => database.remove());

describe('GET /api/health', () => {
  it('reports a working database', async () => {
    const { connection } = database;
    const response = await buildApp({ secret, database: connection }).inject('/api/health');
    expect(response.statusCode).toBe(200);
    expect(healthSchema.parse(response.json())).toEqual({ status: 'ok', database: 'ok' });
    await connection.close();
  });

  it('answers 503 when the database is unavailable', async () => {
    const { connection } = database;
    await connection.close();
    const response = await buildApp({ secret, database: connection }).inject('/api/health');
    expect(response.statusCode).toBe(503);
    expect(healthSchema.parse(response.json())).toEqual({ status: 'error', database: 'error' });
  });
});
