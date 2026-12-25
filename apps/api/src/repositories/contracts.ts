import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, schema, type Database } from '@smi/db';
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

/** Contracts of each account, with their entries. Those of the others are treated as unknown. */
export class ContractRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  list(userId: string): Contract[] {
    const rows = this.#db
      .select()
      .from(contract)
      .where(eq(contract.userId, userId))
      .orderBy(desc(contract.startDate), desc(contract.createdAt))
      .all();
    const found = this.#db
      .select({ contractId: workEntry.contractId, entry: entryColumns })
      .from(workEntry)
      .where(eq(workEntry.userId, userId))
      .orderBy(asc(workEntry.date), asc(workEntry.id))
      .all();
    const entries = Map.groupBy(found, ({ contractId }) => contractId);
    return rows.map((row) =>
      toContract(
        row,
        (entries.get(row.id) ?? []).map(({ entry }) => entry),
      ),
    );
  }

  create(userId: string, { entries, ...values }: ContractRequest): Contract {
    return this.#db.transaction(() => {
      this.#checkEmployer(userId, values.employerId);
      const row = this.#db
        .insert(contract)
        .values({ id: randomUUID(), userId, createdAt: new Date(), ...values })
        .returning()
        .get();
      this.#saveEntries(userId, row.id, entries);
      return toContract(row, this.#listEntries(row.id));
    });
  }

  /** Returns undefined when the account has no such contract. */
  update(
    userId: string,
    id: string,
    { entries, ...values }: ContractRequest,
  ): Contract | undefined {
    return this.#db.transaction(() => {
      if (!this.#db.select().from(contract).where(isOwn(userId, id)).get()) return undefined;
      this.#checkEmployer(userId, values.employerId);
      const row = this.#db.update(contract).set(values).where(isOwn(userId, id)).returning().get();
      this.#saveEntries(userId, id, entries);
      return toContract(row, this.#listEntries(id));
    });
  }

  /** Deletes a contract and its entries. Returns false when the account has no such contract. */
  delete(userId: string, id: string): boolean {
    return this.#db.delete(contract).where(isOwn(userId, id)).run().changes > 0;
  }

  /** Records the payment of entries, whatever their contracts. Changes all of them or none. */
  setPayment(userId: string, { entryIds, paidOn }: PaymentRequest): void {
    this.#db.transaction(() => {
      for (const id of entryIds) {
        const isOwnEntry = and(eq(workEntry.userId, userId), eq(workEntry.id, id));
        const { changes } = this.#db.update(workEntry).set({ paidOn }).where(isOwnEntry).run();
        if (changes === 0) throw unknownEntry();
      }
    });
  }

  #listEntries(contractId: string): WorkEntry[] {
    return this.#db
      .select(entryColumns)
      .from(workEntry)
      .where(eq(workEntry.contractId, contractId))
      .orderBy(asc(workEntry.date), asc(workEntry.id))
      .all();
  }

  /** Makes the entries of a contract match the request. Those that remain keep their identifier. */
  #saveEntries(userId: string, contractId: string, entries: RequestedEntries): void {
    const removed = new Set(this.#listEntries(contractId).map(({ id }) => id));
    for (const { id, ...values } of entries) {
      if (id === undefined) {
        this.#db
          .insert(workEntry)
          .values({ id: randomUUID(), userId, contractId, ...values })
          .run();
      } else if (removed.delete(id)) {
        this.#db.update(workEntry).set(values).where(eq(workEntry.id, id)).run();
      } else {
        throw unknownEntry();
      }
    }
    for (const id of removed) this.#db.delete(workEntry).where(eq(workEntry.id, id)).run();
  }

  #checkEmployer(userId: string, id: string): void {
    const found = this.#db
      .select({ id: employer.id })
      .from(employer)
      .where(and(eq(employer.userId, userId), eq(employer.id, id)))
      .get();
    if (!found) throw new HttpError(404, 'NOT_FOUND', 'Unknown employer');
  }
}
