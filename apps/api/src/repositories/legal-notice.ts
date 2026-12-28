import { eq, type Database, type Tables } from '@smi/db';
import { legalNoticeSchema, type LegalNotice } from '@smi/schemas';

const rowId = 1;

const empty: LegalNotice = {
  publisherName: '',
  publisherAddress: '',
  publisherEmail: '',
  publisherPhone: '',
  publicationDirector: '',
  hostName: '',
  hostAddress: '',
  hostPhone: '',
  privacyContact: '',
  additionalText: '',
};

export class LegalNoticeRepository {
  readonly #db: Database;
  readonly #tables: Tables;

  constructor(db: Database) {
    this.#db = db;
    this.#tables = db.tables;
  }

  async read(): Promise<LegalNotice> {
    const { legalNotice } = this.#tables;
    const [row] = await this.#db.select().from(legalNotice).where(eq(legalNotice.id, rowId));
    // Leaves out the identifier of the row.
    return row ? legalNoticeSchema.parse(row) : empty;
  }

  async update(notice: LegalNotice): Promise<void> {
    const { legalNotice } = this.#tables;
    await this.#db
      .insert(legalNotice)
      .values({ id: rowId, ...notice })
      .onConflictDoUpdate({ target: legalNotice.id, set: notice });
  }
}
