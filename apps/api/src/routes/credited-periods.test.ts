import { creditedPeriodSchema, creditedPeriodsSchema } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const path = '/api/credited-periods';
const maternity = {
  kind: 'maternity',
  startDate: '2026-02-01',
  endDate: '2026-05-31',
  hours: null,
};
const training = {
  kind: 'training',
  startDate: '2026-09-01',
  endDate: '2026-09-05',
  hours: 32.5,
};
let server: TestServer;
let administrator: TestBrowser;

beforeEach(async () => {
  server = await createTestServer();
  administrator = await server.setup();
});
afterEach(() => server.close());

const addMember = () =>
  server.addMember({ email: 'member@example.org', password: 'another password' });

async function create(browser: TestBrowser, body: object) {
  const response = await browser.send('POST', path, body);
  expect(response.statusCode).toBe(201);
  return creditedPeriodSchema.parse(response.json());
}

const list = async (browser: TestBrowser) =>
  creditedPeriodsSchema.parse((await browser.send('GET', path)).json());

describe('credited periods', () => {
  it('are created, then listed with the latest first', async () => {
    const first = await create(administrator, maternity);
    const second = await create(administrator, training);
    expect(first).toEqual({ id: first.id, ...maternity });
    expect(await list(administrator)).toEqual([second, first]);
  });

  it('are changed, then deleted', async () => {
    const { id } = await create(administrator, maternity);
    const changed = await administrator.send('PUT', `${path}/${id}`, training);
    expect(changed.statusCode).toBe(200);
    expect(changed.json()).toEqual({ id, ...training });
    expect(await list(administrator)).toEqual([{ id, ...training }]);

    const remove = () => administrator.send('DELETE', `${path}/${id}`);
    expect((await remove()).statusCode).toBe(204);
    expect((await remove()).statusCode).toBe(404);
    expect(await list(administrator)).toEqual([]);
  });

  it('are refused when they are not valid', async () => {
    const { id } = await create(administrator, maternity);
    const body = { ...maternity, endDate: '2026-01-31' };
    for (const response of [
      await administrator.send('POST', path, body),
      await administrator.send('PUT', `${path}/${id}`, body),
    ]) {
      expect(response.statusCode).toBe(400);
    }
    expect(await list(administrator)).toEqual([{ id, ...maternity }]);
  });

  it('are closed to visitors', async () => {
    const { id } = await create(administrator, maternity);
    const visitor = server.browser();
    for (const response of [
      await visitor.send('GET', path),
      await visitor.send('POST', path, maternity),
      await visitor.send('PUT', `${path}/${id}`, maternity),
      await visitor.send('DELETE', `${path}/${id}`),
    ]) {
      expect(response.statusCode).toBe(401);
    }
  });
});

describe('isolation between accounts', () => {
  it('hides the periods of the others, even from the administrator', async () => {
    const member = await addMember();
    const own = await create(administrator, maternity);
    const other = await create(member, training);
    expect(await list(administrator)).toEqual([own]);
    expect(await list(member)).toEqual([other]);
  });

  it('answers as if the period of another account did not exist', async () => {
    const member = await addMember();
    const period = await create(member, maternity);
    for (const send of [
      (id: string) => administrator.send('PUT', `${path}/${id}`, training),
      (id: string) => administrator.send('DELETE', `${path}/${id}`),
    ]) {
      const response = await send(period.id);
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual((await send('unknown')).json());
    }
    expect(await list(member)).toEqual([period]);
  });

  it('ignores an owner named in the request', async () => {
    const member = await addMember();
    const { id: userId } = (await member.user()) ?? {};
    const { id } = await create(administrator, { ...maternity, userId });
    await administrator.send('PUT', `${path}/${id}`, { ...maternity, userId });
    expect(await list(member)).toEqual([]);
    expect(await list(administrator)).toHaveLength(1);
  });
});
