import { eq, type Database, type Tables } from '@smi/db';
import type { Profile } from '@smi/schemas';

export class ProfileRepository {
  readonly #db: Database;
  readonly #tables: Tables;

  constructor(db: Database) {
    this.#db = db;
    this.#tables = db.tables;
  }

  async read(userId: string): Promise<Profile> {
    const { profile } = this.#tables;
    const [row] = await this.#db.select().from(profile).where(eq(profile.userId, userId));
    return {
      birthDate: row?.birthDate ?? null,
      alsaceMoselle: row?.alsaceMoselle ?? false,
      csgRate: row?.csgRate ?? 'standard',
    };
  }

  async update(userId: string, values: Profile): Promise<void> {
    const { profile } = this.#tables;
    await this.#db
      .insert(profile)
      .values({ userId, ...values })
      .onConflictDoUpdate({ target: profile.userId, set: values });
  }
}
