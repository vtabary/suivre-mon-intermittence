import { eq, type Database, type Tables } from '@smi/db';
import type { InstanceSettings } from '@smi/schemas';

const rowId = 1;

export class SettingsRepository {
  readonly #db: Database;
  readonly #tables: Tables;

  constructor(db: Database) {
    this.#db = db;
    this.#tables = db.tables;
  }

  async read(): Promise<InstanceSettings> {
    const { instanceSetting } = this.#tables;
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
    const { instanceSetting } = this.#tables;
    await this.#db
      .insert(instanceSetting)
      .values({ id: rowId, ...settings })
      .onConflictDoUpdate({ target: instanceSetting.id, set: settings });
  }
}
