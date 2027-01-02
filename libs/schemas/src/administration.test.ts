import { describe, expect, it } from 'vitest';
import { oidcStatusSchema, signInOptionsSchema } from './administration.ts';

const options = {
  setupRequired: false,
  openRegistration: false,
  captcha: false,
  turnstile: false,
  oidc: null,
  emailEnabled: false,
  passkeyOrigin: null,
  matomo: null,
};

describe('sign-in options', () => {
  it('accepts an instance without any other service', () => {
    expect(signInOptionsSchema.parse(options)).toEqual(options);
  });

  it('only accepts a complete address of Matomo', () => {
    const matomo = { endpoint: 'https://stats.example.org/matomo.php', siteId: 1 };
    expect(signInOptionsSchema.parse({ ...options, matomo }).matomo).toEqual(matomo);
    for (const wrong of [{ siteId: 1 }, { ...matomo, endpoint: 'matomo.php' }]) {
      expect(signInOptionsSchema.safeParse({ ...options, matomo: wrong }).success).toBe(false);
    }
  });
});

describe('state of the provider', () => {
  it('leaves out the secret', () => {
    const status = {
      label: 'Test',
      issuer: 'https://auth.example.org',
      clientId: 'smi',
      redirectUri: 'https://smi.example.org/api/oidc/callback',
      reachable: true,
    };
    expect(oidcStatusSchema.parse({ ...status, clientSecret: 'secret' })).toEqual(status);
  });
});
