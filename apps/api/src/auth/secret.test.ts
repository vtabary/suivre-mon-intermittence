import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { loadSecret } from './secret.ts';

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'smi-secret-'));
});
afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

it('creates a private secret once, then keeps it', () => {
  const filePath = join(folder, 'data', 'auth-secret');
  const secret = loadSecret(filePath);
  expect(secret).toMatch(/^[\w-]{43}$/);
  expect(statSync(filePath).mode & 0o777).toBe(0o600);
  expect(loadSecret(filePath)).toBe(secret);
});

it('refuses an empty file instead of signing with a weak secret', () => {
  const filePath = join(folder, 'auth-secret');
  writeFileSync(filePath, '\n');
  expect(() => loadSecret(filePath)).toThrow('too short');
});
