import type { LegalNotice } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestServer, type TestServer } from '../test-server.ts';

const empty: LegalNotice = {
  publisherName: '',
  publisherAddress: '',
  publisherEmail: '',
  publisherPhone: '',
  publicationDirector: '',
  hostName: '',
  hostAddress: '',
  hostPhone: '',
  privacyContact: '',
  additionalText: '',
};
const path = '/api/admin/legal-notice';
let server: TestServer;

beforeEach(async () => {
  server = await createTestServer();
});
afterEach(() => server.close());

const read = async (): Promise<unknown> =>
  (await server.browser().send('GET', '/api/legal-notice')).json();

describe('legal notice', () => {
  it('is empty at first, then shows visitors what the administrator wrote', async () => {
    const browser = await server.setup();
    expect(await read()).toEqual(empty);

    const first = { ...empty, publisherName: 'Asso', hostAddress: '1 rue A\n75001 Paris' };
    expect((await browser.send('PUT', path, first)).json()).toEqual(first);
    expect(await read()).toEqual(first);

    const second = { ...empty, publicationDirector: 'Camille' };
    await browser.send('PUT', path, second);
    expect(await read()).toEqual(second);
  });

  it('is only changed by the administrator', async () => {
    await server.setup();
    const member = await server.addMember({
      email: 'guest@example.org',
      password: 'another password',
    });
    const forged = { ...empty, publisherName: 'Forged' };
    expect((await member.send('PUT', path, forged)).statusCode).toBe(403);
    expect((await server.browser().send('PUT', path, forged)).statusCode).toBe(401);
    expect(await read()).toEqual(empty);
  });

  it('refuses a malformed notice', async () => {
    const browser = await server.setup();
    const response = await browser.send('PUT', path, { ...empty, publisherEmail: 'nobody' });
    expect(response.statusCode).toBe(400);
    expect(await read()).toEqual(empty);
  });
});
