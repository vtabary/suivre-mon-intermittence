import { entitlementSchema, entitlementsSchema } from '@smi/schemas';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

const path = '/api/entitlements';
const first = {
  annexe: '10',
  contractEndDate: '2025-03-15',
  anniversaryDate: '2026-03-15',
  dailyAllowanceCents: 5243,
  paidLeaveWaitingDays: 18,
  salaryWaitingDays: 0,
  remainingDays: null,
  remainingOn: null,
};
const second = {
  annexe: '8',
  contractEndDate: '2026-02-20',
  anniversaryDate: '2027-02-20',
  dailyAllowanceCents: null,
  paidLeaveWaitingDays: null,
  salaryWaitingDays: null,
  remainingDays: null,
  remainingOn: null,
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
  return entitlementSchema.parse(response.json());
}

const list = async (browser: TestBrowser) =>
  entitlementsSchema.parse((await browser.send('GET', path)).json());

describe('entitlements', () => {
  it('are created, then listed with the latest first', async () => {
    const older = await create(administrator, first);
    const newer = await create(administrator, second);
    expect(older).toEqual({ id: older.id, ...first });
    expect(await list(administrator)).toEqual([newer, older]);
  });

  it('keep the days left in the general scheme', async () => {
    const general = { ...second, annexe: 'general', remainingDays: 120, remainingOn: '2026-12-31' };
    const created = await create(administrator, general);
    expect(await list(administrator)).toEqual([{ id: created.id, ...general }]);
  });

  it('are changed, then deleted', async () => {
    const { id } = await create(administrator, first);
    const changed = await administrator.send('PUT', `${path}/${id}`, second);
    expect(changed.statusCode).toBe(200);
    expect(changed.json()).toEqual({ id, ...second });
    expect(await list(administrator)).toEqual([{ id, ...second }]);

    const remove = () => administrator.send('DELETE', `${path}/${id}`);
    expect((await remove()).statusCode).toBe(204);
    expect((await remove()).statusCode).toBe(404);
    expect(await list(administrator)).toEqual([]);
  });

  it('are refused when they are not valid', async () => {
    const { id } = await create(administrator, first);
    const body = { ...first, anniversaryDate: '2025-03-15' };
    for (const response of [
      await administrator.send('POST', path, body),
      await administrator.send('PUT', `${path}/${id}`, body),
    ]) {
      expect(response.statusCode).toBe(400);
    }
    expect(await list(administrator)).toEqual([{ id, ...first }]);
  });

  it('are refused when the end of the contract already opened others', async () => {
    const { id } = await create(administrator, first);
    const other = await create(administrator, second);
    const body = { ...second, contractEndDate: first.contractEndDate };
    for (const response of [
      await administrator.send('POST', path, body),
      await administrator.send('PUT', `${path}/${other.id}`, body),
    ]) {
      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ code: 'ENTITLEMENT_ALREADY_EXISTS' });
    }
    // Unchanged on its own.
    expect((await administrator.send('PUT', `${path}/${id}`, first)).statusCode).toBe(200);
    // Another account can have the same.
    await create(await addMember(), first);
    expect(await list(administrator)).toHaveLength(2);
  });

  it('are closed to visitors', async () => {
    const { id } = await create(administrator, first);
    const visitor = server.browser();
    for (const response of [
      await visitor.send('GET', path),
      await visitor.send('POST', path, first),
      await visitor.send('PUT', `${path}/${id}`, first),
      await visitor.send('DELETE', `${path}/${id}`),
    ]) {
      expect(response.statusCode).toBe(401);
    }
  });
});

describe('isolation between accounts', () => {
  it('hides the rights of the others, even from the administrator', async () => {
    const member = await addMember();
    const own = await create(administrator, first);
    const other = await create(member, second);
    expect(await list(administrator)).toEqual([own]);
    expect(await list(member)).toEqual([other]);
  });

  it('answers as if the rights of another account did not exist', async () => {
    const member = await addMember();
    const entitlement = await create(member, first);
    for (const send of [
      (id: string) => administrator.send('PUT', `${path}/${id}`, second),
      (id: string) => administrator.send('DELETE', `${path}/${id}`),
    ]) {
      const response = await send(entitlement.id);
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual((await send('unknown')).json());
    }
    expect(await list(member)).toEqual([entitlement]);
  });

  it('ignores an owner named in the request', async () => {
    const member = await addMember();
    const { id: userId } = (await member.user()) ?? {};
    const { id } = await create(administrator, { ...first, userId });
    await administrator.send('PUT', `${path}/${id}`, { ...first, userId });
    expect(await list(member)).toEqual([]);
    expect(await list(administrator)).toHaveLength(1);
  });
});
