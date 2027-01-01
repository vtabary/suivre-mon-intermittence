import { eq, type Database, type Tables } from '@smi/db';
import type { Onboarding } from '@smi/schemas';

/** Progress of each account in the assistant of the first use. */
export class OnboardingRepository {
  readonly #db: Database;
  readonly #tables: Tables;

  constructor(db: Database) {
    this.#db = db;
    this.#tables = db.tables;
  }

  /** Returns null until the assistant is left or continued. */
  async read(userId: string): Promise<Onboarding | null> {
    const { onboarding } = this.#tables;
    const [row] = await this.#db
      .select({
        step: onboarding.step,
        situation: onboarding.situation,
        trade: onboarding.trade,
      })
      .from(onboarding)
      .where(eq(onboarding.userId, userId));
    return row ?? null;
  }

  async update(userId: string, values: Onboarding): Promise<void> {
    const { onboarding } = this.#tables;
    await this.#db
      .insert(onboarding)
      .values({ userId, ...values })
      .onConflictDoUpdate({ target: onboarding.userId, set: values });
  }
}
