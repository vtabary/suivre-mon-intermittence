import { randomUUID } from 'node:crypto';
import { and, eq, schema, type Database } from '@smi/db';
import type { Employer, EmployerRequest } from '@smi/schemas';
import { HttpError } from '../http.ts';

const { employer } = schema;

const columns = { id: employer.id, name: employer.name, siret: employer.siret };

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
    const isOwn = and(eq(employer.userId, userId), eq(employer.id, id));
    if (!this.#db.select(columns).from(employer).where(isOwn).get()) return undefined;
    this.#checkSiret(userId, values.siret, id);
    return this.#db.update(employer).set(values).where(isOwn).returning(columns).get();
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
