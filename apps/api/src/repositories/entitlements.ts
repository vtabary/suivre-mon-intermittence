import { randomUUID } from 'node:crypto';
import { and, desc, eq, type Database, type Tables, type Transaction } from '@smi/db';
import type { Entitlement, EntitlementRequest } from '@smi/schemas';
import { HttpError } from '../http.ts';

const columns = ({ entitlement }: Tables) => ({
  id: entitlement.id,
  annexe: entitlement.annexe,
  contractEndDate: entitlement.contractEndDate,
  anniversaryDate: entitlement.anniversaryDate,
  dailyAllowanceCents: entitlement.dailyAllowanceCents,
  paidLeaveWaitingDays: entitlement.paidLeaveWaitingDays,
  salaryWaitingDays: entitlement.salaryWaitingDays,
  remainingDays: entitlement.remainingDays,
  remainingOn: entitlement.remainingOn,
});

const isOwn = ({ entitlement }: Tables, userId: string, id: string) =>
  and(eq(entitlement.userId, userId), eq(entitlement.id, id));

/** Rights opened by each account. Those of the others are treated as unknown. */
export class EntitlementRepository {
  readonly #db: Database;
  readonly #tables: Tables;

  constructor(db: Database) {
    this.#db = db;
    this.#tables = db.tables;
  }

  async list(userId: string): Promise<Entitlement[]> {
    const { entitlement } = this.#tables;
    return this.#db
      .select(columns(this.#tables))
      .from(entitlement)
      .where(eq(entitlement.userId, userId))
      .orderBy(desc(entitlement.contractEndDate));
  }

  create(userId: string, values: EntitlementRequest): Promise<Entitlement> {
    return this.#db.transaction(async (tx) => {
      await this.#checkContractEnd(tx, userId, values.contractEndDate);
      const created = { id: randomUUID(), ...values };
      await tx.insert(this.#tables.entitlement).values({ userId, ...created });
      return created;
    });
  }

  /** Returns undefined when the account has no such rights. */
  update(userId: string, id: string, values: EntitlementRequest): Promise<Entitlement | undefined> {
    const { entitlement } = this.#tables;
    return this.#db.transaction(async (tx) => {
      const own = isOwn(this.#tables, userId, id);
      const found = await tx.select({ id: entitlement.id }).from(entitlement).where(own);
      if (found.length === 0) return undefined;
      await this.#checkContractEnd(tx, userId, values.contractEndDate, id);
      await tx.update(entitlement).set(values).where(own);
      return { id, ...values };
    });
  }

  /** Returns false when the account has no such rights. */
  async delete(userId: string, id: string): Promise<boolean> {
    const { entitlement } = this.#tables;
    const deleted = await this.#db
      .delete(entitlement)
      .where(isOwn(this.#tables, userId, id))
      .returning({ id: entitlement.id });
    return deleted.length > 0;
  }

  /** Refuses the end of a contract that already opened other rights of the account. */
  async #checkContractEnd(
    tx: Transaction,
    userId: string,
    contractEndDate: string,
    ownId?: string,
  ): Promise<void> {
    const { entitlement } = this.#tables;
    const [found] = await tx
      .select({ id: entitlement.id })
      .from(entitlement)
      .where(and(eq(entitlement.userId, userId), eq(entitlement.contractEndDate, contractEndDate)));
    if (found && found.id !== ownId) {
      throw new HttpError(
        409,
        'ENTITLEMENT_ALREADY_EXISTS',
        'The end of this contract already opened rights',
      );
    }
  }
}
