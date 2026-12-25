import { randomUUID } from 'node:crypto';
import { and, eq, type Database, type Tables, type Transaction } from '@smi/db';
import type { Employer, EmployerRequest } from '@smi/schemas';
import { HttpError } from '../http.ts';

const columns = ({ employer }: Tables) => ({
  id: employer.id,
  name: employer.name,
  siret: employer.siret,
});

const isOwn = ({ employer }: Tables, userId: string, id: string) =>
  and(eq(employer.userId, userId), eq(employer.id, id));

/** Employers of each account. Those of the other accounts are treated as unknown. */
export class EmployerRepository {
  readonly #db: Database;
  readonly #tables: Tables;

  constructor(db: Database) {
    this.#db = db;
    this.#tables = db.tables;
  }

  async list(userId: string): Promise<Employer[]> {
    const { employer } = this.#tables;
    const found = await this.#db
      .select(columns(this.#tables))
      .from(employer)
      .where(eq(employer.userId, userId));
    // The order must not depend on the database: SQLite would put the accents last.
    return found.sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }));
  }

  create(userId: string, { name, siret }: EmployerRequest): Promise<Employer> {
    const { employer } = this.#tables;
    return this.#db.transaction(async (tx) => {
      await this.#checkSiret(tx, userId, siret);
      const created = { id: randomUUID(), name, siret };
      await tx.insert(employer).values({ userId, ...created });
      return created;
    });
  }

  /** Returns undefined when the account has no such employer. */
  update(
    userId: string,
    id: string,
    { name, siret }: EmployerRequest,
  ): Promise<Employer | undefined> {
    const { employer } = this.#tables;
    return this.#db.transaction(async (tx) => {
      if (!(await this.#exists(tx, userId, id))) return undefined;
      await this.#checkSiret(tx, userId, siret, id);
      await tx
        .update(employer)
        .set({ name, siret })
        .where(isOwn(this.#tables, userId, id));
      return { id, name, siret };
    });
  }

  /**
   * Deletes an employer, unless a contract uses it. Returns false when the account has no such
   * employer.
   */
  delete(userId: string, id: string): Promise<boolean> {
    const { contract, employer } = this.#tables;
    return this.#db.transaction(async (tx) => {
      if (!(await this.#exists(tx, userId, id))) return false;
      const used = await tx
        .select({ id: contract.id })
        .from(contract)
        .where(eq(contract.employerId, id))
        .limit(1);
      if (used.length > 0) {
        throw new HttpError(409, 'EMPLOYER_IN_USE', 'A contract uses this employer');
      }
      await tx.delete(employer).where(isOwn(this.#tables, userId, id));
      return true;
    });
  }

  async #exists(tx: Transaction, userId: string, id: string): Promise<boolean> {
    const { employer } = this.#tables;
    const found = await tx
      .select({ id: employer.id })
      .from(employer)
      .where(isOwn(this.#tables, userId, id));
    return found.length > 0;
  }

  /** Refuses the SIRET of another employer of the account. */
  async #checkSiret(
    tx: Transaction,
    userId: string,
    siret: string | null,
    ownId?: string,
  ): Promise<void> {
    if (siret === null) return;
    const { employer } = this.#tables;
    const [found] = await tx
      .select({ id: employer.id })
      .from(employer)
      .where(and(eq(employer.userId, userId), eq(employer.siret, siret)));
    if (found && found.id !== ownId) {
      throw new HttpError(409, 'SIRET_ALREADY_USED', 'Another employer has this SIRET');
    }
  }
}
