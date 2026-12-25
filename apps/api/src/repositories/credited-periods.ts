import { randomUUID } from 'node:crypto';
import { and, desc, eq, type Database, type Tables } from '@smi/db';
import type { CreditedPeriod, CreditedPeriodRequest } from '@smi/schemas';

const columns = ({ creditedPeriod }: Tables) => ({
  id: creditedPeriod.id,
  kind: creditedPeriod.kind,
  startDate: creditedPeriod.startDate,
  endDate: creditedPeriod.endDate,
  hours: creditedPeriod.hours,
});

const isOwn = ({ creditedPeriod }: Tables, userId: string, id: string) =>
  and(eq(creditedPeriod.userId, userId), eq(creditedPeriod.id, id));

/** Absences and trainings of each account. Those of the others are treated as unknown. */
export class CreditedPeriodRepository {
  readonly #db: Database;
  readonly #tables: Tables;

  constructor(db: Database) {
    this.#db = db;
    this.#tables = db.tables;
  }

  async list(userId: string): Promise<CreditedPeriod[]> {
    const { creditedPeriod } = this.#tables;
    return this.#db
      .select(columns(this.#tables))
      .from(creditedPeriod)
      .where(eq(creditedPeriod.userId, userId))
      .orderBy(desc(creditedPeriod.startDate), desc(creditedPeriod.id));
  }

  async create(userId: string, values: CreditedPeriodRequest): Promise<CreditedPeriod> {
    const created = { id: randomUUID(), ...values };
    await this.#db.insert(this.#tables.creditedPeriod).values({ userId, ...created });
    return created;
  }

  /** Returns undefined when the account has no such period. */
  async update(
    userId: string,
    id: string,
    values: CreditedPeriodRequest,
  ): Promise<CreditedPeriod | undefined> {
    const [updated] = await this.#db
      .update(this.#tables.creditedPeriod)
      .set(values)
      .where(isOwn(this.#tables, userId, id))
      .returning(columns(this.#tables));
    return updated;
  }

  /** Returns false when the account has no such period. */
  async delete(userId: string, id: string): Promise<boolean> {
    const { creditedPeriod } = this.#tables;
    const deleted = await this.#db
      .delete(creditedPeriod)
      .where(isOwn(this.#tables, userId, id))
      .returning({ id: creditedPeriod.id });
    return deleted.length > 0;
  }
}
