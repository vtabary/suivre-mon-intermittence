import { randomUUID } from 'node:crypto';
import { and, desc, eq, gt, lte, schema, type Database } from '@smi/db';
import { createToken, hashToken } from '../auth/token.ts';

const { invitation } = schema;

export type Invitation = typeof invitation.$inferSelect;

/** A link that has not been used after this long no longer works. */
export const invitationLifetime = 7 * 24 * 60 * 60 * 1000;

const isValid = (token: string) =>
  and(eq(invitation.tokenHash, hashToken(token)), gt(invitation.expiresAt, new Date()));

export class InvitationRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  /** Creates an invitation and returns its token, which cannot be read again afterwards. */
  async create(label: string): Promise<{ invitation: Invitation; token: string }> {
    const now = new Date();
    await this.#db.delete(invitation).where(lte(invitation.expiresAt, now));
    const token = createToken();
    const created = {
      id: randomUUID(),
      tokenHash: hashToken(token),
      label,
      email: null,
      createdAt: now,
      expiresAt: new Date(now.getTime() + invitationLifetime),
    };
    await this.#db.insert(invitation).values(created);
    return { invitation: created, token };
  }

  /** Lists the invitations that can still be used. */
  async list(): Promise<Invitation[]> {
    return this.#db
      .select()
      .from(invitation)
      .where(gt(invitation.expiresAt, new Date()))
      .orderBy(desc(invitation.createdAt));
  }

  async find(token: string): Promise<Invitation | undefined> {
    const [found] = await this.#db.select().from(invitation).where(isValid(token));
    return found;
  }

  /** Remembers that the link was sent to this address. */
  async recordDelivery(id: string, email: string): Promise<void> {
    await this.#db.update(invitation).set({ email }).where(eq(invitation.id, id));
  }

  /** Returns false when there is no such invitation. */
  async delete(id: string): Promise<boolean> {
    const deleted = await this.#db
      .delete(invitation)
      .where(eq(invitation.id, id))
      .returning({ id: invitation.id });
    return deleted.length > 0;
  }

  /** Uses up an invitation. Returns undefined when it is no longer valid. */
  async consume(token: string): Promise<Invitation | undefined> {
    const [consumed] = await this.#db.delete(invitation).where(isValid(token)).returning();
    return consumed;
  }
}
