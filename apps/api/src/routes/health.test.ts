import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '@smi/db';
import { healthSchema } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app.ts';
import { secret } from '../test-server.ts';

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'smi-api-'));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

describe('GET /api/health', () => {
  it('reports a working database', async () => {
    const database = await openDatabase(join(folder, 'smi.sqlite'));
    const response = await buildApp({ secret, database }).inject('/api/health');
    expect(response.statusCode).toBe(200);
    expect(healthSchema.parse(response.json())).toEqual({ status: 'ok', database: 'ok' });
    await database.close();
  });

  it('answers 503 when the database is unavailable', async () => {
    const database = await openDatabase(join(folder, 'smi.sqlite'));
    await database.close();
    const response = await buildApp({ secret, database }).inject('/api/health');
    expect(response.statusCode).toBe(503);
    expect(healthSchema.parse(response.json())).toEqual({ status: 'error', database: 'error' });
  });
});
