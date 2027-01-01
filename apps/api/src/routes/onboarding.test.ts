import { onboardingStateSchema, type Onboarding } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const path = '/api/onboarding';
const postponed: Onboarding = { step: 'situation', situation: null, trade: null };
const started: Onboarding = { step: 'contracts', situation: 'current', trade: 'both' };
let server: TestServer;
let administrator: TestBrowser;

beforeEach(async () => {
  server = await createTestServer();
  administrator = await server.setup();
});
afterEach(() => server.close());

const read = async (browser: TestBrowser) =>
  onboardingStateSchema.parse((await browser.send('GET', path)).json()).onboarding;

describe('onboarding', () => {
  it('is unknown until it is postponed, then follows the steps', async () => {
    expect(await read(administrator)).toBeNull();
    for (const onboarding of [postponed, started, { ...started, step: 'done' }]) {
      const response = await administrator.send('PUT', path, onboarding);
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual(onboarding);
      expect(await read(administrator)).toEqual(onboarding);
    }
  });

  it('refuses invalid values', async () => {
    for (const changes of [{ step: 'other' }, { situation: 'other' }, { trade: 'general' }]) {
      const response = await administrator.send('PUT', path, { ...started, ...changes });
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ code: 'INVALID_REQUEST' });
    }
    expect(await read(administrator)).toBeNull();
  });

  it('is closed to visitors', async () => {
    const visitor = server.browser();
    expect((await visitor.send('GET', path)).statusCode).toBe(401);
    expect((await visitor.send('PUT', path, started)).statusCode).toBe(401);
  });

  it('is separate for each account, even from the administrator', async () => {
    const member = await server.addMember({
      email: 'member@example.org',
      password: 'another password',
    });
    await member.send('PUT', path, started);
    expect(await read(administrator)).toBeNull();

    // Naming another account changes nothing.
    const { id: userId } = (await member.user()) ?? {};
    await administrator.send('PUT', path, { ...postponed, userId });
    expect(await read(member)).toEqual(started);
    expect(await read(administrator)).toEqual(postponed);
  });
});
