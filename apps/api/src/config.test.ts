import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';

describe('loadConfig', () => {
  it('is only reachable from this machine by default', () => {
    expect(loadConfig({})).toEqual({
      host: '127.0.0.1',
      port: 3000,
      databasePath: resolve('data/smi.sqlite'),
      databaseUrl: undefined,
      secretPath: resolve('data/auth-secret'),
      webFolder: undefined,
      trustedProxies: [],
      hsts: true,
      oidc: undefined,
      passkeys: undefined,
      email: undefined,
      turnstile: undefined,
      matomo: undefined,
      logLevel: 'info',
    });
  });

  it('reads the environment', () => {
    const config = loadConfig({
      HOST: '0.0.0.0',
      PORT: '8080',
      DATA_DIR: '/data',
      WEB_DIR: '/web',
      TRUSTED_PROXIES: '192.168.1.2, 172.16.0.0/12',
    });
    expect(config).toMatchObject({
      host: '0.0.0.0',
      port: 8080,
      databasePath: '/data/smi.sqlite',
      secretPath: '/data/auth-secret',
      webFolder: '/web',
      trustedProxies: ['192.168.1.2', '172.16.0.0/12'],
    });
  });

  it.each(['abc', '', '70000'])('rejects port "%s" and names the setting', (PORT) => {
    expect(() => loadConfig({ PORT })).toThrow(/PORT/);
  });

  it.each([
    ['', true],
    ['true', true],
    ['false', false],
  ])('reads HSTS "%s" as %s', (HSTS, hsts) => {
    expect(loadConfig({ HSTS }).hsts).toBe(hsts);
  });

  it('rejects an unclear HSTS', () => {
    expect(() => loadConfig({ HSTS: 'maybe' })).toThrow(/HSTS/);
  });

  it('rejects a trusted proxy that is not an address', () => {
    expect(() => loadConfig({ TRUSTED_PROXIES: 'proxy.local' })).toThrow(/TRUSTED_PROXIES/);
  });

  it.each(['postgresql://smi:secret@database/smi', 'postgres://localhost:5433/smi'])(
    'uses the PostgreSQL database %s',
    (DATABASE_URL) => {
      expect(loadConfig({ DATABASE_URL }).databaseUrl).toBe(DATABASE_URL);
    },
  );

  it('uses SQLite when Docker Compose passes an empty address', () => {
    expect(loadConfig({ DATABASE_URL: '' }).databaseUrl).toBeUndefined();
  });

  it.each(['mysql://smi:secret@database/smi', 'smi:secret@database'])(
    'rejects the database %s without repeating it',
    (DATABASE_URL) => {
      const load = () => loadConfig({ DATABASE_URL });
      expect(load).toThrow(/DATABASE_URL/);
      expect(load).not.toThrow(/secret/);
    },
  );

  describe('passkeys', () => {
    it.each([
      ['https://smi.example.org', 'smi.example.org'],
      ['https://smi.example.org:8443/', 'smi.example.org'],
      ['http://localhost:5173', 'localhost'],
    ])('are offered at %s', (PUBLIC_URL, domain) => {
      const origin = new URL(PUBLIC_URL).origin;
      expect(loadConfig({ PUBLIC_URL }).passkeys).toEqual({ domain, origin });
    });

    // Browsers would refuse them.
    it.each(['', 'http://smi.example.org', 'https://192.168.1.2', 'https://[::1]'])(
      'are off at "%s"',
      (PUBLIC_URL) => {
        expect(loadConfig({ PUBLIC_URL }).passkeys).toBeUndefined();
      },
    );
  });

  describe('OpenID Connect', () => {
    const complete = {
      PUBLIC_URL: 'https://smi.example.org/',
      OIDC_ISSUER: 'https://auth.example.org/application/o/smi/',
      OIDC_CLIENT_ID: 'smi',
      OIDC_CLIENT_SECRET: 'a secret',
    };

    it('reads the provider', () => {
      expect(loadConfig({ ...complete, OIDC_LABEL: 'Authentik' }).oidc).toEqual({
        issuer: 'https://auth.example.org/application/o/smi',
        clientId: 'smi',
        clientSecret: 'a secret',
        label: 'Authentik',
        redirectUri: 'https://smi.example.org/api/oidc/callback',
      });
    });

    it('is off when Docker Compose passes empty settings', () => {
      const empty = Object.fromEntries(Object.keys(complete).map((name) => [name, '']));
      expect(loadConfig({ ...empty, OIDC_LABEL: '' }).oidc).toBeUndefined();
      expect(loadConfig({ PUBLIC_URL: complete.PUBLIC_URL }).oidc).toBeUndefined();
    });

    it.each(Object.keys(complete))('names %s when only this one is missing', (name) => {
      expect(() => loadConfig({ ...complete, [name]: '' })).toThrow(new RegExp(`needs ${name}$`));
    });

    it('does not repeat the secret in the error', () => {
      const load = () => loadConfig({ OIDC_CLIENT_SECRET: complete.OIDC_CLIENT_SECRET });
      expect(load).toThrow(/OIDC_ISSUER/);
      expect(load).not.toThrow(/a secret/);
    });

    it.each(['smi.example.org', 'ftp://smi.example.org', 'https://example.org/smi'])(
      'rejects the public address %s',
      (PUBLIC_URL) => {
        expect(() => loadConfig({ ...complete, PUBLIC_URL })).toThrow(/PUBLIC_URL/);
      },
    );
  });

  describe('Turnstile', () => {
    const keys = { TURNSTILE_SITE_KEY: 'site', TURNSTILE_SECRET_KEY: 'a secret' };

    it('reads the keys', () => {
      expect(loadConfig(keys).turnstile).toEqual({ siteKey: 'site', secretKey: 'a secret' });
    });

    it.each(Object.keys(keys))('names %s when only this one is missing', (name) => {
      const load = () => loadConfig({ ...keys, [name]: '' });
      expect(load).toThrow(new RegExp(`needs ${name}$`));
      expect(load).not.toThrow(/a secret/);
    });
  });

  describe('Matomo', () => {
    const settings = { MATOMO_URL: 'https://stats.example.org', MATOMO_SITE_ID: '3' };

    it.each([
      ['https://stats.example.org', 'https://stats.example.org/matomo.php'],
      ['https://example.org/matomo', 'https://example.org/matomo/matomo.php'],
      ['https://example.org/matomo/', 'https://example.org/matomo/matomo.php'],
    ])('finds where %s receives the visits', (url, endpoint) => {
      expect(loadConfig({ ...settings, MATOMO_URL: url }).matomo).toEqual({ endpoint, siteId: 3 });
    });

    it.each(Object.keys(settings))('names %s when only this one is missing', (name) => {
      expect(() => loadConfig({ ...settings, [name]: '' })).toThrow(new RegExp(`needs ${name}$`));
    });

    it.each([
      { MATOMO_URL: 'stats.example.org' },
      { MATOMO_URL: 'https://example.org/;script-src *' },
      { MATOMO_URL: 'https://example.org/?a=b' },
      { MATOMO_SITE_ID: '0' },
      { MATOMO_SITE_ID: 'site' },
    ])('rejects %o', (wrong) => {
      expect(() => loadConfig({ ...settings, ...wrong })).toThrow(
        new RegExp(Object.keys(wrong).join()),
      );
    });
  });

  describe('SMTP', () => {
    const required = {
      PUBLIC_URL: 'https://smi.example.org',
      SMTP_HOST: 'smtp.example.org',
      SMTP_FROM: 'smi@example.org',
    };
    const credentials = { SMTP_USER: 'smi', SMTP_PASSWORD: 'a secret' };

    it('requires encryption by default', () => {
      expect(loadConfig({ ...required, ...credentials }).email).toEqual({
        host: 'smtp.example.org',
        port: 587,
        security: 'starttls',
        credentials: { user: 'smi', password: 'a secret' },
        from: 'smi@example.org',
        publicUrl: 'https://smi.example.org',
      });
    });

    it.each([
      [{ SMTP_SECURITY: 'tls' }, 465],
      [{ SMTP_SECURITY: 'none' }, 25],
      [{ SMTP_SECURITY: 'none', SMTP_PORT: '1025' }, 1025],
    ])('chooses the port for %o', (settings, port) => {
      const { email } = loadConfig({ ...required, ...settings });
      expect(email).toMatchObject({ port, credentials: undefined });
    });

    it('is off when Docker Compose passes empty settings', () => {
      const names = ['HOST', 'PORT', 'SECURITY', 'USER', 'PASSWORD', 'FROM'];
      const empty = Object.fromEntries(names.map((name) => [`SMTP_${name}`, '']));
      expect(loadConfig(empty).email).toBeUndefined();
    });

    it.each(Object.keys({ ...required, ...credentials }))(
      'names %s when only this one is missing, without repeating the password',
      (name) => {
        const load = () => loadConfig({ ...required, ...credentials, [name]: '' });
        expect(load).toThrow(new RegExp(`needs ${name}$`));
        expect(load).not.toThrow(/a secret/);
      },
    );

    it.each([{ SMTP_SECURITY: 'ssl' }, { SMTP_PORT: '0' }, { SMTP_FROM: 'smi' }])(
      'rejects %o',
      (settings) => {
        expect(() => loadConfig({ ...required, ...settings })).toThrow(
          new RegExp(Object.keys(settings).join()),
        );
      },
    );
  });
});
