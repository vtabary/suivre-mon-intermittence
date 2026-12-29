import {
  contractSchema,
  contractsSchema,
  employerSchema,
  employersSchema,
  type Contract,
  type ContractRequest,
  type ImportedContract,
} from '@smi/schemas';
import { eq } from '@smi/db';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestServer, type TestBrowser, type TestServer } from '../test-server.ts';

let server: TestServer;
let administrator: TestBrowser;
let employerId: string;

beforeEach(async () => {
  server = await createTestServer();
  administrator = await server.setup();
  employerId = await addEmployer(administrator);
});
afterEach(() => server.close());

const addMember = () =>
  server.addMember({ email: 'member@example.org', password: 'another password' });

async function addEmployer(browser: TestBrowser): Promise<string> {
  const body = { name: 'Théâtre', siret: null };
  return employerSchema.parse((await browser.send('POST', '/api/employers', body)).json()).id;
}

const day = {
  date: '2026-06-01',
  basis: 'day' as const,
  hours: null,
  rehearsal: false,
  grossCents: 15_000,
};
const hours = { ...day, date: '2026-06-02', basis: 'hours' as const, hours: 7.5, rehearsal: true };

const build = (changes: Partial<ContractRequest> = {}): ContractRequest => ({
  employerId,
  label: 'L’Avare',
  annexe: '10',
  status: 'signed',
  startDate: '2026-06-01',
  endDate: '2026-06-03',
  entries: [day],
  ...changes,
});

async function create(browser: TestBrowser, body = build()): Promise<Contract> {
  const response = await browser.send('POST', '/api/contracts', body);
  expect(response.statusCode).toBe(201);
  return contractSchema.parse(response.json());
}

const list = async (browser: TestBrowser) =>
  contractsSchema.parse((await browser.send('GET', '/api/contracts')).json());

describe('contracts', () => {
  it('are created with their entries, sorted by date', async () => {
    const body = build({ entries: [hours, day] });
    const created = await create(administrator, body);
    expect(created).toMatchObject({ ...body, entries: [day, hours] });
    expect(await list(administrator)).toEqual([created]);
  });

  it('are listed from the latest to the oldest', async () => {
    const dated = (date: string) =>
      create(administrator, build({ startDate: date, endDate: date, entries: [{ ...day, date }] }));
    const june = await dated('2026-06-10');
    const august = await dated('2026-08-10');
    const july = await dated('2026-07-10');
    expect(await list(administrator)).toEqual([august, july, june]);
  });

  it('are changed, and the entries that remain keep their identifier', async () => {
    const other = await create(administrator);
    const { id, createdAt, entries } = await create(
      administrator,
      build({ entries: [day, hours] }),
    );
    const kept = { ...hours, id: entries[1]?.id ?? '', hours: 4 };
    const added = { ...day, date: '2026-06-03', grossCents: null };
    const body = build({ label: '', status: 'pending', entries: [added, kept] });
    const response = await administrator.send('PUT', `/api/contracts/${id}`, body);
    expect(response.statusCode).toBe(200);
    const changed = contractSchema.parse(response.json());
    expect(changed).toMatchObject({ ...body, id, createdAt, entries: [kept, added] });
    expect(await list(administrator)).toEqual(expect.arrayContaining([changed, other]));
  });

  it('are deleted with their entries', async () => {
    const kept = await create(administrator);
    const { id } = await create(administrator);
    const remove = () => administrator.send('DELETE', `/api/contracts/${id}`);
    expect((await remove()).statusCode).toBe(204);
    expect((await remove()).statusCode).toBe(404);
    expect(await list(administrator)).toEqual([kept]);
    expect(await server.database.db.select().from(server.tables.workEntry)).toHaveLength(1);
  });

  it('refuses an invalid contract', async () => {
    const response = await administrator.send('POST', '/api/contracts', build({ annexe: '8' }));
    expect(response.statusCode).toBe(400);
    expect(await list(administrator)).toEqual([]);
  });

  it('saves nothing when an entry or the employer is unknown', async () => {
    const created = await create(administrator);
    const path = `/api/contracts/${created.id}`;
    const unknownEntry = [{ ...hours }, { ...day, id: 'unknown' }];
    for (const response of [
      await administrator.send('POST', '/api/contracts', build({ employerId: 'unknown' })),
      await administrator.send('POST', '/api/contracts', build({ entries: unknownEntry })),
      await administrator.send('PUT', path, build({ employerId: 'unknown' })),
      await administrator.send('PUT', path, build({ status: 'pending', entries: unknownEntry })),
    ]) {
      expect(response.statusCode).toBe(404);
    }
    expect(await list(administrator)).toEqual([created]);
  });

  it('are closed to visitors', async () => {
    const { id } = await create(administrator);
    const visitor = server.browser();
    for (const response of [
      await visitor.send('GET', '/api/contracts'),
      await visitor.send('POST', '/api/contracts', build()),
      await visitor.send('PUT', `/api/contracts/${id}`, build()),
      await visitor.send('DELETE', `/api/contracts/${id}`),
    ]) {
      expect(response.statusCode).toBe(401);
    }
  });

  it('do not prevent the deletion of the account', async () => {
    const member = await addMember();
    await create(member, build({ employerId: await addEmployer(member) }));
    const { id = '' } = (await member.user()) ?? {};
    await server.database.db.delete(server.tables.user).where(eq(server.tables.user.id, id));
    expect(await server.database.db.select().from(server.tables.workEntry)).toEqual([]);
  });
});

describe('payments', () => {
  const pay = (browser: TestBrowser, entryIds: string[], paidOn: string | null) =>
    browser.send('PUT', '/api/payments', { entryIds, paidOn });
  const idsOf = ({ entries }: Contract) => entries.map(({ id }) => id);
  const payments = async (browser: TestBrowser) =>
    (await list(browser)).flatMap(({ entries }) => entries.map(({ paidOn }) => paidOn));

  it('are recorded for several contracts at once, then cancelled', async () => {
    const first = await create(administrator, build({ entries: [day, hours] }));
    const second = await create(administrator);
    expect(await payments(administrator)).toEqual([null, null, null]);

    const ids = [...idsOf(first), ...idsOf(second)];
    expect((await pay(administrator, ids, '2026-07-05')).statusCode).toBe(204);
    expect(await payments(administrator)).toEqual(['2026-07-05', '2026-07-05', '2026-07-05']);

    expect((await pay(administrator, idsOf(second), null)).statusCode).toBe(204);
    expect((await payments(administrator)).filter((paidOn) => paidOn === null)).toHaveLength(1);
  });

  it('are kept when the contract changes', async () => {
    const created = await create(administrator);
    await pay(administrator, idsOf(created), '2026-07-05');
    const body = build({ entries: [{ ...day, id: idsOf(created)[0], grossCents: 1 }, hours] });
    await administrator.send('PUT', `/api/contracts/${created.id}`, body);
    expect(await payments(administrator)).toEqual(['2026-07-05', null]);
  });

  it('can come before the work', async () => {
    const entries = [{ ...day, date: '2099-12-31' }];
    const created = await create(administrator, build({ endDate: '2099-12-31', entries }));
    expect((await pay(administrator, idsOf(created), '2026-07-05')).statusCode).toBe(204);
    expect(await payments(administrator)).toEqual(['2026-07-05']);
  });

  it('cannot be in the future', async () => {
    const created = await create(administrator);
    expect((await pay(administrator, idsOf(created), '2099-12-31')).statusCode).toBe(400);
    expect(await payments(administrator)).toEqual([null]);
  });

  it('are closed to visitors', async () => {
    const created = await create(administrator);
    expect((await pay(server.browser(), idsOf(created), null)).statusCode).toBe(401);
  });

  it('are isolated between accounts', async () => {
    const member = await addMember();
    const other = await create(member, build({ employerId: await addEmployer(member) }));
    const own = await create(administrator);
    const refused = await pay(administrator, [...idsOf(own), ...idsOf(other)], '2026-07-05');
    const unknown = await pay(administrator, [...idsOf(own), 'unknown'], '2026-07-05');
    expect(refused.statusCode).toBe(404);
    expect(refused.json()).toEqual(unknown.json());
    expect(await payments(administrator)).toEqual([null]);
    expect(await payments(member)).toEqual([null]);
  });
});

describe('isolation between accounts', () => {
  it('hides the contracts of the others, even from the administrator', async () => {
    const member = await addMember();
    const own = await create(administrator);
    const other = await create(member, build({ employerId: await addEmployer(member) }));
    expect(await list(administrator)).toEqual([own]);
    expect(await list(member)).toEqual([other]);
  });

  it('answers as if the contract of another account did not exist', async () => {
    const member = await addMember();
    const contract = await create(member, build({ employerId: await addEmployer(member) }));
    for (const send of [
      (id: string) => administrator.send('PUT', `/api/contracts/${id}`, build()),
      (id: string) => administrator.send('DELETE', `/api/contracts/${id}`),
    ]) {
      const response = await send(contract.id);
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual((await send('unknown')).json());
    }
    expect(await list(member)).toEqual([contract]);
  });

  it('refuses the employer and the entries of another account', async () => {
    const member = await addMember();
    const contract = await create(member, build({ employerId: await addEmployer(member) }));
    const own = await create(administrator);
    const [entry] = contract.entries;
    for (const body of [
      build({ employerId: contract.employerId }),
      build({ entries: [{ ...day, id: entry?.id, grossCents: 1 }] }),
    ]) {
      for (const response of [
        await administrator.send('POST', '/api/contracts', body),
        await administrator.send('PUT', `/api/contracts/${own.id}`, body),
      ]) {
        expect(response.statusCode).toBe(404);
      }
    }
    expect(await list(member)).toEqual([contract]);
    expect(await list(administrator)).toEqual([own]);
  });

  it('ignores an owner named in the request', async () => {
    const member = await addMember();
    const { id: userId } = (await member.user()) ?? {};
    await administrator.send('POST', '/api/contracts', { ...build(), userId });
    expect(await list(member)).toEqual([]);
    expect(await list(administrator)).toHaveLength(1);
  });
});

describe('import', () => {
  const imported = (changes: Partial<ImportedContract> = {}): ImportedContract => ({
    label: 'L’Avare',
    annexe: '10',
    status: 'signed',
    startDate: '2026-06-01',
    endDate: '2026-06-03',
    employer: { name: 'Festival' },
    entries: [{ ...day, paidOn: null }],
    ...changes,
  });
  const send = (browser: TestBrowser, ...contracts: ImportedContract[]) =>
    browser.send('POST', '/api/contracts/import', { contracts });
  const employers = async (browser: TestBrowser) =>
    employersSchema.parse((await browser.send('GET', '/api/employers')).json());

  it('creates the contracts, and each new employer once', async () => {
    const paid = { ...day, paidOn: '2026-07-05' };
    const response = await send(
      administrator,
      imported({ label: 'A', entries: [paid, { ...hours, paidOn: null }] }),
      imported({ label: 'B' }),
      imported({ label: 'C', employer: { id: employerId } }),
    );
    expect(response.statusCode).toBe(204);
    const festival = (await employers(administrator)).filter(({ name }) => name === 'Festival');
    expect(festival).toHaveLength(1);
    const found = new Map((await list(administrator)).map((one) => [one.label, one]));
    expect(found.size).toBe(3);
    expect(found.get('A')).toMatchObject({
      employerId: festival[0]?.id,
      entries: [paid, { ...hours, paidOn: null }],
    });
    expect(found.get('B')?.employerId).toBe(festival[0]?.id);
    expect(found.get('C')?.employerId).toBe(employerId);
  });

  it('creates nothing when an employer belongs to another account', async () => {
    const member = await addMember();
    const response = await send(member, imported(), imported({ employer: { id: employerId } }));
    expect(response.statusCode).toBe(404);
    expect(await list(member)).toEqual([]);
    expect(await employers(member)).toEqual([]);
  });

  it('refuses a payment in the future', async () => {
    const entries = [{ ...day, paidOn: '2099-01-01' }];
    expect((await send(administrator, imported({ entries }))).statusCode).toBe(400);
    expect(await list(administrator)).toEqual([]);
  });

  it('accepts more than the usual size of a request', async () => {
    const many = Array.from({ length: 1000 }, () =>
      imported({
        label: '€'.repeat(100),
        employer: { name: '€'.repeat(200) },
        entries: Array.from({ length: 5 }, () => ({ ...day, paidOn: null })),
      }),
    );
    // Default limit of the server.
    expect(Buffer.byteLength(JSON.stringify(many))).toBeGreaterThan(1024 * 1024);
    expect((await send(administrator, ...many)).statusCode).toBe(204);
    expect(await list(administrator)).toHaveLength(1000);
  });

  it('is closed to visitors', async () => {
    expect((await send(server.browser(), imported())).statusCode).toBe(401);
  });
});
