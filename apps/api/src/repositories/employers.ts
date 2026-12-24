import { randomUUID } from 'node:crypto';
import { and, eq, schema, type Database } from '@smi/db';
import type { Employer, EmployerRequest } from '@smi/schemas';
import { HttpError } from '../http.ts';

const { contract, employer } = schema;

const columns = { id: employer.id, name: employer.name, siret: employer.siret };

const isOwn = (userId: string, id: string) => and(eq(employer.userId, userId), eq(employer.id, id));

/** Employers of each account. Those of the other accounts are treated as unknown. */
export class EmployerRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  list(userId: string): Employer[] {
    const found = this.#db.select(columns).from(employer).where(eq(employer.userId, userId)).all();
    // SQLite would put the names that start with an accent last.
    return found.sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }));
  }

  create(userId: string, values: EmployerRequest): Employer {
    this.#checkSiret(userId, values.siret);
    return this.#db
      .insert(employer)
      .values({ id: randomUUID(), userId, ...values })
      .returning(columns)
      .get();
  }

  /** Returns undefined when the account has no such employer. */
  update(userId: string, id: string, values: EmployerRequest): Employer | undefined {
    if (!this.#find(userId, id)) return undefined;
    this.#checkSiret(userId, values.siret, id);
    return this.#db.update(employer).set(values).where(isOwn(userId, id)).returning(columns).get();
  }

  /**
   * Deletes an employer, unless a contract uses it. Returns false when the account has no such
   * employer.
   */
  delete(userId: string, id: string): boolean {
    if (!this.#find(userId, id)) return false;
    const used = this.#db
      .select({ id: contract.id })
      .from(contract)
      .where(eq(contract.employerId, id))
      .limit(1)
      .get();
    if (used) throw new HttpError(409, 'EMPLOYER_IN_USE', 'A contract uses this employer');
    this.#db.delete(employer).where(isOwn(userId, id)).run();
    return true;
  }

  #find(userId: string, id: string): Employer | undefined {
    return this.#db.select(columns).from(employer).where(isOwn(userId, id)).get();
  }

  /** Refuses the SIRET of another employer of the account. */
  #checkSiret(userId: string, siret: string | null, ownId?: string): void {
    if (siret === null) return;
    const found = this.#db
      .select(columns)
      .from(employer)
      .where(and(eq(employer.userId, userId), eq(employer.siret, siret)))
      .get();
    if (found && found.id !== ownId) {
      throw new HttpError(409, 'SIRET_ALREADY_USED', 'Another employer has this SIRET');
    }
  }
}
