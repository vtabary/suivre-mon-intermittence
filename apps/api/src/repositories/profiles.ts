import { eq, schema, type Database } from '@smi/db';
import type { Profile } from '@smi/schemas';

const { profile } = schema;

export class ProfileRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  read(userId: string): Profile {
    const row = this.#db.select().from(profile).where(eq(profile.userId, userId)).get();
    return {
      birthDate: row?.birthDate ?? null,
      usualAnnexe: row?.usualAnnexe ?? null,
      alsaceMoselle: row?.alsaceMoselle ?? false,
      csgRate: row?.csgRate ?? 'standard',
    };
  }

  update(userId: string, values: Profile): void {
    this.#db
      .insert(profile)
      .values({ userId, ...values })
      .onConflictDoUpdate({ target: profile.userId, set: values })
      .run();
  }
}
