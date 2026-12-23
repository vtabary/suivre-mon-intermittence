import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';

describe('loadConfig', () => {
  it('is only reachable from this machine by default', () => {
    expect(loadConfig({})).toEqual({
      host: '127.0.0.1',
      port: 3000,
      databasePath: resolve('data/smi.sqlite'),
      secretPath: resolve('data/auth-secret'),
      webFolder: undefined,
      trustedProxies: [],
      oidc: undefined,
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

  it('rejects a trusted proxy that is not an address', () => {
    expect(() => loadConfig({ TRUSTED_PROXIES: 'proxy.local' })).toThrow(/TRUSTED_PROXIES/);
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
});
