import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, type Database, type Tables, type Transaction } from '@smi/db';
import {
  type Contract,
  type ContractImport,
  type ContractRequest,
  type PaymentRequest,
  type WorkEntry,
} from '@smi/schemas';
import { HttpError } from '../http.ts';

type ContractRow = Tables['contract']['$inferSelect'];
type RequestedEntries = ContractRequest['entries'];

const entryColumns = ({ workEntry }: Tables) => ({
  id: workEntry.id,
  date: workEntry.date,
  basis: workEntry.basis,
  hours: workEntry.hours,
  rehearsal: workEntry.rehearsal,
  grossCents: workEntry.grossCents,
});

export const unknownContract = () => new HttpError(404, 'NOT_FOUND', 'Unknown contract');
const unknownEntry = () => new HttpError(404, 'NOT_FOUND', 'Unknown entry');

const isOwn = ({ contract }: Tables, userId: string, id: string) =>
  and(eq(contract.userId, userId), eq(contract.id, id));

const toContract = (row: ContractRow, entries: WorkEntry[]): Contract => ({
  id: row.id,
  employerId: row.employerId,
  label: row.label,
  annexe: row.annexe,
  status: row.status,
  startDate: row.startDate,
  endDate: row.endDate,
  paidOn: row.paidOn,
  createdAt: row.createdAt.toISOString(),
  entries,
});

/** Contracts of each account, with their entries. Those of the others are treated as unknown. */
export class ContractRepository {
  readonly #db: Database;
  readonly #tables: Tables;

  constructor(db: Database) {
    this.#db = db;
    this.#tables = db.tables;
  }

  async list(userId: string): Promise<Contract[]> {
    const { contract, workEntry } = this.#tables;
    const rows = await this.#db
      .select()
      .from(contract)
      .where(eq(contract.userId, userId))
      .orderBy(desc(contract.startDate), desc(contract.createdAt));
    const found = await this.#db
      .select({ contractId: workEntry.contractId, entry: entryColumns(this.#tables) })
      .from(workEntry)
      .where(eq(workEntry.userId, userId))
      .orderBy(asc(workEntry.date), asc(workEntry.id));
    const entries = Map.groupBy(found, ({ contractId }) => contractId);
    return rows.map((row) =>
      toContract(
        row,
        (entries.get(row.id) ?? []).map(({ entry }) => entry),
      ),
    );
  }

  create(userId: string, { entries, ...values }: ContractRequest): Promise<Contract> {
    const { contract } = this.#tables;
    return this.#db.transaction(async (tx) => {
      await this.#checkEmployer(tx, userId, values.employerId);
      const row = { id: randomUUID(), userId, createdAt: new Date(), paidOn: null, ...values };
      await tx.insert(contract).values(row);
      await this.#saveEntries(tx, userId, row.id, entries);
      return toContract(row, await this.#listEntries(tx, row.id));
    });
  }

  /** Creates several contracts and their new employers. Creates all of them or none. */
  import(userId: string, { contracts }: ContractImport): Promise<void> {
    const { contract, employer: employers, workEntry } = this.#tables;
    return this.#db.transaction(async (tx) => {
      /** Identifiers of the employers that are created, by name. */
      const created = new Map<string, string>();
      const known = new Set<string>();
      for (const { employer, entries, ...values } of contracts) {
        let employerId: string;
        if ('id' in employer) {
          employerId = employer.id;
          if (!known.has(employerId)) await this.#checkEmployer(tx, userId, employerId);
          known.add(employerId);
        } else {
          employerId = created.get(employer.name) ?? randomUUID();
          if (!created.has(employer.name)) {
            const row = { id: employerId, userId, name: employer.name, siret: null };
            await tx.insert(employers).values(row);
            created.set(employer.name, employerId);
          }
        }
        const id = randomUUID();
        await tx
          .insert(contract)
          .values({ id, userId, employerId, createdAt: new Date(), ...values });
        await tx
          .insert(workEntry)
          .values(entries.map((entry) => ({ id: randomUUID(), userId, contractId: id, ...entry })));
      }
    });
  }

  /** Returns undefined when the account has no such contract. */
  update(
    userId: string,
    id: string,
    { entries, ...values }: ContractRequest,
  ): Promise<Contract | undefined> {
    const { contract } = this.#tables;
    return this.#db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(contract)
        .where(isOwn(this.#tables, userId, id));
      if (!row) return undefined;
      await this.#checkEmployer(tx, userId, values.employerId);
      await tx
        .update(contract)
        .set(values)
        .where(isOwn(this.#tables, userId, id));
      await this.#saveEntries(tx, userId, id, entries);
      return toContract({ ...row, ...values }, await this.#listEntries(tx, id));
    });
  }

  /** Deletes a contract and its entries. Returns false when the account has no such contract. */
  async delete(userId: string, id: string): Promise<boolean> {
    const { contract } = this.#tables;
    const deleted = await this.#db
      .delete(contract)
      .where(isOwn(this.#tables, userId, id))
      .returning({ id: contract.id });
    return deleted.length > 0;
  }

  /** Records the payment of several contracts. Changes all of them or none. */
  setPayment(userId: string, { contractIds, paidOn }: PaymentRequest): Promise<void> {
    const { contract } = this.#tables;
    return this.#db.transaction(async (tx) => {
      for (const id of contractIds) {
        const updated = await tx
          .update(contract)
          .set({ paidOn })
          .where(isOwn(this.#tables, userId, id))
          .returning({ id: contract.id });
        if (updated.length === 0) throw unknownContract();
      }
    });
  }

  async #listEntries(tx: Transaction, contractId: string): Promise<WorkEntry[]> {
    const { workEntry } = this.#tables;
    return tx
      .select(entryColumns(this.#tables))
      .from(workEntry)
      .where(eq(workEntry.contractId, contractId))
      .orderBy(asc(workEntry.date), asc(workEntry.id));
  }

  /** Makes the entries of a contract match the request. Those that remain keep their identifier. */
  async #saveEntries(
    tx: Transaction,
    userId: string,
    contractId: string,
    entries: RequestedEntries,
  ): Promise<void> {
    const { workEntry } = this.#tables;
    const removed = new Set((await this.#listEntries(tx, contractId)).map(({ id }) => id));
    for (const { id, ...values } of entries) {
      if (id === undefined) {
        await tx.insert(workEntry).values({ id: randomUUID(), userId, contractId, ...values });
      } else if (removed.delete(id)) {
        await tx.update(workEntry).set(values).where(eq(workEntry.id, id));
      } else {
        throw unknownEntry();
      }
    }
    for (const id of removed) await tx.delete(workEntry).where(eq(workEntry.id, id));
  }

  async #checkEmployer(tx: Transaction, userId: string, id: string): Promise<void> {
    const { employer } = this.#tables;
    const found = await tx
      .select({ id: employer.id })
      .from(employer)
      .where(and(eq(employer.userId, userId), eq(employer.id, id)));
    if (found.length === 0) throw new HttpError(404, 'NOT_FOUND', 'Unknown employer');
  }
}
