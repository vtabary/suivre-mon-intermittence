import { profileSchema, type Profile } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const initial: Profile = {
  birthDate: null,
  usualAnnexe: null,
  alsaceMoselle: false,
  csgRate: 'standard',
};
const filled: Profile = {
  birthDate: '1985-04-12',
  usualAnnexe: 10,
  alsaceMoselle: true,
  csgRate: 'reduced',
};
let server: TestServer;
let administrator: TestBrowser;

beforeEach(async () => {
  server = createTestServer();
  administrator = await server.setup();
});
afterEach(() => server.close());

const read = async (browser: TestBrowser) =>
  profileSchema.parse((await browser.send('GET', '/api/profile')).json());

describe('profile', () => {
  it('is empty until it is filled in, then can be changed and emptied', async () => {
    expect(await read(administrator)).toEqual(initial);
    for (const profile of [filled, initial]) {
      const response = await administrator.send('PUT', '/api/profile', profile);
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual(profile);
      expect(await read(administrator)).toEqual(profile);
    }
  });

  it('refuses invalid values', async () => {
    const response = await administrator.send('PUT', '/api/profile', { ...filled, usualAnnexe: 9 });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: 'INVALID_REQUEST' });
    expect(await read(administrator)).toEqual(initial);
  });

  it('is closed to visitors', async () => {
    const visitor = server.browser();
    expect((await visitor.send('GET', '/api/profile')).statusCode).toBe(401);
    expect((await visitor.send('PUT', '/api/profile', filled)).statusCode).toBe(401);
  });

  it('is separate for each account, even from the administrator', async () => {
    const member = await server.addMember({
      email: 'member@example.org',
      password: 'another password',
    });
    await member.send('PUT', '/api/profile', filled);
    expect(await read(administrator)).toEqual(initial);

    // Naming another account changes nothing.
    const { id: userId } = (await member.user()) ?? {};
    await administrator.send('PUT', '/api/profile', { ...initial, userId, csgRate: 'exempt' });
    expect(await read(member)).toEqual(filled);
    expect(await read(administrator)).toEqual({ ...initial, csgRate: 'exempt' });
  });
});
