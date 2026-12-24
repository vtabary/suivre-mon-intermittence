import { employerSchema, employersSchema } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const siret = '73282932000074';
let server: TestServer;
let administrator: TestBrowser;

beforeEach(async () => {
  server = createTestServer();
  administrator = await server.setup();
});
afterEach(() => server.close());

const addMember = () =>
  server.addMember({ email: 'member@example.org', password: 'another password' });

async function create(browser: TestBrowser, name: string, number: string | null = null) {
  const response = await browser.send('POST', '/api/employers', { name, siret: number });
  expect(response.statusCode).toBe(201);
  return employerSchema.parse(response.json());
}

const list = async (browser: TestBrowser) =>
  employersSchema.parse((await browser.send('GET', '/api/employers')).json());

describe('employers', () => {
  it('are created, then listed by name', async () => {
    for (const name of ['Zénith', 'école de musique', 'Festival', 'Été en scène']) {
      await create(administrator, name);
    }
    expect((await list(administrator)).map(({ name }) => name)).toEqual([
      'école de musique',
      'Été en scène',
      'Festival',
      'Zénith',
    ]);
  });

  it('are changed, and can keep or lose their SIRET', async () => {
    const { id } = await create(administrator, 'Théatre', '732 829 320 00074');
    for (const values of [
      { name: 'Théâtre', siret },
      { name: 'Théâtre', siret: null },
    ]) {
      const response = await administrator.send('PUT', `/api/employers/${id}`, values);
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ id, ...values });
      expect(await list(administrator)).toEqual([{ id, ...values }]);
    }
  });

  it('cannot share a SIRET', async () => {
    const first = await create(administrator, 'Théâtre', siret);
    const second = await create(administrator, 'Festival');
    for (const response of [
      await administrator.send('POST', '/api/employers', { name: 'Copie', siret }),
      await administrator.send('PUT', `/api/employers/${second.id}`, { name: 'Copie', siret }),
    ]) {
      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ code: 'SIRET_ALREADY_USED' });
    }
    expect(await list(administrator)).toEqual([second, first]);
  });

  it.each([
    { name: ' ', siret: null },
    { name: 'Théâtre', siret: '73282932000075' },
    { name: 'Théâtre' },
  ])('refuses %o', async (body) => {
    const response = await administrator.send('POST', '/api/employers', body);
    expect(response.statusCode).toBe(400);
    expect(await list(administrator)).toEqual([]);
  });

  it('are closed to visitors', async () => {
    const { id } = await create(administrator, 'Théâtre');
    const visitor = server.browser();
    const body = { name: 'Copie', siret: null };
    for (const response of [
      await visitor.send('GET', '/api/employers'),
      await visitor.send('POST', '/api/employers', body),
      await visitor.send('PUT', `/api/employers/${id}`, body),
    ]) {
      expect(response.statusCode).toBe(401);
    }
  });
});

describe('isolation between accounts', () => {
  it('hides the employers of the others, even from the administrator', async () => {
    const member = await addMember();
    const own = await create(administrator, 'Festival');
    const other = await create(member, 'Théâtre');
    expect(await list(administrator)).toEqual([own]);
    expect(await list(member)).toEqual([other]);
  });

  it('answers as if the employer of another account did not exist', async () => {
    const member = await addMember();
    const employer = await create(member, 'Théâtre', siret);
    const change = (id: string) =>
      administrator.send('PUT', `/api/employers/${id}`, { name: 'Changé', siret });
    const response = await change(employer.id);
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual((await change('unknown')).json());
    expect(await list(member)).toEqual([employer]);
  });

  it('ignores an owner named in the request', async () => {
    const member = await addMember();
    const { id: userId } = (await member.user()) ?? {};
    const body = { name: 'Théâtre', siret: null, userId };
    const created = await administrator.send('POST', '/api/employers', body);
    const { id } = employerSchema.parse(created.json());
    await administrator.send('PUT', `/api/employers/${id}`, body);
    expect(await list(member)).toEqual([]);
    expect(await list(administrator)).toHaveLength(1);
  });

  it('lets two accounts have the same employer', async () => {
    const member = await addMember();
    await create(administrator, 'Théâtre', siret);
    await create(member, 'Théâtre', siret);
    expect(await list(member)).toHaveLength(1);
  });
});
