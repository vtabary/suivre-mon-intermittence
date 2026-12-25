import { eq, schema, type Database } from '@smi/db';
import type { InstanceSettings } from '@smi/schemas';

const { instanceSetting } = schema;

const rowId = 1;

export class SettingsRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async read(): Promise<InstanceSettings> {
    const [row] = await this.#db
      .select()
      .from(instanceSetting)
      .where(eq(instanceSetting.id, rowId));
    // Everything that opens the instance to strangers is off until the administrator decides.
    return {
      openRegistration: row?.openRegistration ?? false,
      openOidcRegistration: row?.openOidcRegistration ?? false,
    };
  }

  async update(settings: InstanceSettings): Promise<void> {
    await this.#db
      .insert(instanceSetting)
      .values({ id: rowId, ...settings })
      .onConflictDoUpdate({ target: instanceSetting.id, set: settings });
  }
}
