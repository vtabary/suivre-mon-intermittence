import { contractSchema, employerSchema, employersSchema } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const siret = '73282932000074';
let server: TestServer;
let administrator: TestBrowser;

beforeEach(async () => {
  server = await createTestServer();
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

  it('cannot share a SIRET, even with simultaneous requests', async () => {
    const responses = await Promise.all(
      ['a', 'b', 'c'].map((name) => administrator.send('POST', '/api/employers', { name, siret })),
    );
    expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([201, 409, 409]);
  });

  it('are deleted, and free their SIRET', async () => {
    const kept = await create(administrator, 'Festival');
    const { id } = await create(administrator, 'Théâtre', siret);
    const remove = () => administrator.send('DELETE', `/api/employers/${id}`);
    expect((await remove()).statusCode).toBe(204);
    expect((await remove()).statusCode).toBe(404);
    expect(await list(administrator)).toEqual([kept]);
    await create(administrator, 'Théâtre', siret);
  });

  it('cannot be deleted while a contract uses them', async () => {
    const employer = await create(administrator, 'Théâtre');
    const created = await administrator.send('POST', '/api/contracts', {
      employerId: employer.id,
      label: '',
      annexe: '10',
      status: 'pending',
      startDate: '2026-06-01',
      endDate: '2026-06-01',
      entries: [
        {
          date: '2026-06-01',
          basis: 'day',
          hours: null,
          rehearsal: false,
          grossCents: null,
        },
      ],
    });
    const contract = contractSchema.parse(created.json());
    const remove = () => administrator.send('DELETE', `/api/employers/${employer.id}`);
    const refused = await remove();
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toMatchObject({ code: 'EMPLOYER_IN_USE' });
    expect(await list(administrator)).toEqual([employer]);

    await administrator.send('DELETE', `/api/contracts/${contract.id}`);
    expect((await remove()).statusCode).toBe(204);
    expect(await list(administrator)).toEqual([]);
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
      await visitor.send('DELETE', `/api/employers/${id}`),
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
    for (const send of [
      (id: string) => administrator.send('PUT', `/api/employers/${id}`, { name: 'Changé', siret }),
      (id: string) => administrator.send('DELETE', `/api/employers/${id}`),
    ]) {
      const response = await send(employer.id);
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual((await send('unknown')).json());
    }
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
