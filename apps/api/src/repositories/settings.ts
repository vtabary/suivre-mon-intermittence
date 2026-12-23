import { eq, schema, type Database } from '@smi/db';
import type { InstanceSettings } from '@smi/schemas';

const { instanceSetting } = schema;

const rowId = 1;

export class SettingsRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  read(): InstanceSettings {
    const row = this.#db.select().from(instanceSetting).where(eq(instanceSetting.id, rowId)).get();
    // Everything that opens the instance to strangers is off until the administrator decides.
    return {
      openRegistration: row?.openRegistration ?? false,
      openOidcRegistration: row?.openOidcRegistration ?? false,
      hidePasswordSignIn: row?.hidePasswordSignIn ?? false,
    };
  }

  update(settings: InstanceSettings): void {
    this.#db
      .insert(instanceSetting)
      .values({ id: rowId, ...settings })
      .onConflictDoUpdate({ target: instanceSetting.id, set: settings })
      .run();
  }
}
