import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openSqlite, type DatabaseConnection } from '@smi/db';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.ts';
import { secret } from './test-server.ts';

const page = { accept: 'text/html,application/xhtml+xml,*/*;q=0.8' };

let folder: string;
let database: DatabaseConnection;
let app: FastifyInstance;

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'smi-web-'));
  database = await openSqlite(join(folder, 'smi.sqlite'));
  const webFolder = join(folder, 'web');
  mkdirSync(join(webFolder, 'assets'), { recursive: true });
  writeFileSync(join(webFolder, 'index.html'), '<title>Interface</title>');
  writeFileSync(join(webFolder, 'assets', 'index-abc123.js'), 'start();');
  app = buildApp({ secret, database, webFolder });
});

afterEach(async () => {
  await app.close();
  await database.close();
  rmSync(folder, { recursive: true, force: true });
});

describe('interface', () => {
  it.each(['/', '/reglages', '/reglages?onglet=1', '/apiculture'])(
    'opens on %s, without being cached',
    async (url) => {
      const response = await app.inject({ url, headers: page });
      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toContain('text/html');
      expect(response.headers['cache-control']).toBe('no-cache');
      expect(response.body).toContain('Interface');
    },
  );

  it('lets browsers keep the hashed files', async () => {
    const response = await app.inject('/assets/index-abc123.js');
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toContain('immutable');
  });

  it.each(['/api', '/api/unknown', '/api?page=1'])(
    'does not hide the unknown route %s',
    async (url) => {
      const response = await app.inject({ url, headers: page });
      expect(response.statusCode).toBe(404);
      expect(response.headers['content-type']).toContain('application/json');
    },
  );

  it('reports a missing file', async () => {
    const response = await app.inject({ url: '/assets/old.js', headers: { accept: '*/*' } });
    expect(response.statusCode).toBe(404);
  });

  it('never serves files outside its folder', async () => {
    const response = await app.inject('/..%2fsmi.sqlite');
    expect(response.statusCode).not.toBe(200);
  });

  it.each([
    '/',
    '/reglages',
    '/assets/index-abc123.js',
    '/api/health',
    '/api/profile',
    '/api/unknown',
  ])('protects %s with the security headers', async (url) => {
    const { headers } = await app.inject({ url, headers: page });
    const policy = String(headers['content-security-policy']).split(';');
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy.some((rule) => rule.startsWith('script-src'))).toBe(false);
    expect(headers).toMatchObject({
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'same-origin',
    });
  });

  it('never forces HTTPS, which a local network does not have', async () => {
    const { headers } = await app.inject({ url: '/', headers: page });
    expect(headers['content-security-policy']).not.toContain('upgrade-insecure-requests');
    expect(headers).not.toHaveProperty('strict-transport-security');
  });

  it('keeps the API available', async () => {
    expect((await app.inject('/api/health')).statusCode).toBe(200);
  });

  it('refuses to start without a built interface', () => {
    expect(() => buildApp({ secret, database, webFolder: join(folder, 'missing') })).toThrow(
      /WEB_DIR/,
    );
  });
});
