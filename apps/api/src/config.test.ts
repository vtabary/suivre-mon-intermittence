import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';

describe('loadConfig', () => {
  it('is only reachable from this machine by default', () => {
    expect(loadConfig({})).toEqual({
      host: '127.0.0.1',
      port: 3000,
      databasePath: resolve('data/smi.sqlite'),
      webFolder: undefined,
      logLevel: 'info',
    });
  });

  it('reads the environment', () => {
    const config = loadConfig({
      HOST: '0.0.0.0',
      PORT: '8080',
      DATA_DIR: '/data',
      WEB_DIR: '/web',
    });
    expect(config).toMatchObject({
      host: '0.0.0.0',
      port: 8080,
      databasePath: '/data/smi.sqlite',
      webFolder: '/web',
    });
  });

  it.each(['abc', '', '70000'])('rejects port "%s" and names the setting', (PORT) => {
    expect(() => loadConfig({ PORT })).toThrow(/PORT/);
  });
});
