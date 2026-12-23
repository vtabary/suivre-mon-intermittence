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
});
