import { eq, schema, type Database } from '@smi/db';
import type { Profile } from '@smi/schemas';

const { profile } = schema;

export class ProfileRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async read(userId: string): Promise<Profile> {
    const [row] = await this.#db.select().from(profile).where(eq(profile.userId, userId));
    return {
      birthDate: row?.birthDate ?? null,
      alsaceMoselle: row?.alsaceMoselle ?? false,
      csgRate: row?.csgRate ?? 'standard',
    };
  }

  async update(userId: string, values: Profile): Promise<void> {
    await this.#db
      .insert(profile)
      .values({ userId, ...values })
      .onConflictDoUpdate({ target: profile.userId, set: values });
  }
}
