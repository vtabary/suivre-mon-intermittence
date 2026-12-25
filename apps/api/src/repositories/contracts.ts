import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, schema, type Database, type Transaction } from '@smi/db';
import {
  type Contract,
  type ContractRequest,
  type PaymentRequest,
  type WorkEntry,
} from '@smi/schemas';
import { HttpError } from '../http.ts';

const { contract, employer, workEntry } = schema;

type ContractRow = typeof contract.$inferSelect;
type RequestedEntries = ContractRequest['entries'];

const entryColumns = {
  id: workEntry.id,
  date: workEntry.date,
  basis: workEntry.basis,
  hours: workEntry.hours,
  rehearsal: workEntry.rehearsal,
  grossCents: workEntry.grossCents,
  paidOn: workEntry.paidOn,
};

const unknownEntry = () => new HttpError(404, 'NOT_FOUND', 'Unknown entry');

const isOwn = (userId: string, id: string) => and(eq(contract.userId, userId), eq(contract.id, id));

const toContract = (row: ContractRow, entries: WorkEntry[]): Contract => ({
  id: row.id,
  employerId: row.employerId,
  label: row.label,
  annexe: row.annexe,
  status: row.status,
  startDate: row.startDate,
  endDate: row.endDate,
  createdAt: row.createdAt.toISOString(),
  entries,
});

const listEntries = (tx: Transaction, contractId: string): Promise<WorkEntry[]> =>
  tx
    .select(entryColumns)
    .from(workEntry)
    .where(eq(workEntry.contractId, contractId))
    .orderBy(asc(workEntry.date), asc(workEntry.id));

/** Makes the entries of a contract match the request. Those that remain keep their identifier. */
async function saveEntries(
  tx: Transaction,
  userId: string,
  contractId: string,
  entries: RequestedEntries,
): Promise<void> {
  const removed = new Set((await listEntries(tx, contractId)).map(({ id }) => id));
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

async function checkEmployer(tx: Transaction, userId: string, id: string): Promise<void> {
  const found = await tx
    .select({ id: employer.id })
    .from(employer)
    .where(and(eq(employer.userId, userId), eq(employer.id, id)));
  if (found.length === 0) throw new HttpError(404, 'NOT_FOUND', 'Unknown employer');
}

/** Contracts of each account, with their entries. Those of the others are treated as unknown. */
export class ContractRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async list(userId: string): Promise<Contract[]> {
    const rows = await this.#db
      .select()
      .from(contract)
      .where(eq(contract.userId, userId))
      .orderBy(desc(contract.startDate), desc(contract.createdAt));
    const found = await this.#db
      .select({ contractId: workEntry.contractId, entry: entryColumns })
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
    return this.#db.transaction(async (tx) => {
      await checkEmployer(tx, userId, values.employerId);
      const row = { id: randomUUID(), userId, createdAt: new Date(), ...values };
      await tx.insert(contract).values(row);
      await saveEntries(tx, userId, row.id, entries);
      return toContract(row, await listEntries(tx, row.id));
    });
  }

  /** Returns undefined when the account has no such contract. */
  update(
    userId: string,
    id: string,
    { entries, ...values }: ContractRequest,
  ): Promise<Contract | undefined> {
    return this.#db.transaction(async (tx) => {
      const [row] = await tx.select().from(contract).where(isOwn(userId, id));
      if (!row) return undefined;
      await checkEmployer(tx, userId, values.employerId);
      await tx.update(contract).set(values).where(isOwn(userId, id));
      await saveEntries(tx, userId, id, entries);
      return toContract({ ...row, ...values }, await listEntries(tx, id));
    });
  }

  /** Deletes a contract and its entries. Returns false when the account has no such contract. */
  async delete(userId: string, id: string): Promise<boolean> {
    const deleted = await this.#db
      .delete(contract)
      .where(isOwn(userId, id))
      .returning({ id: contract.id });
    return deleted.length > 0;
  }

  /** Records the payment of entries, whatever their contracts. Changes all of them or none. */
  setPayment(userId: string, { entryIds, paidOn }: PaymentRequest): Promise<void> {
    return this.#db.transaction(async (tx) => {
      for (const id of entryIds) {
        const updated = await tx
          .update(workEntry)
          .set({ paidOn })
          .where(and(eq(workEntry.userId, userId), eq(workEntry.id, id)))
          .returning({ id: workEntry.id });
        if (updated.length === 0) throw unknownEntry();
      }
    });
  }
}
