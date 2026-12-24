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
  create(label: string): { invitation: Invitation; token: string } {
    const now = new Date();
    this.#db.delete(invitation).where(lte(invitation.expiresAt, now)).run();
    const token = createToken();
    const created = this.#db
      .insert(invitation)
      .values({
        id: randomUUID(),
        tokenHash: hashToken(token),
        label,
        createdAt: now,
        expiresAt: new Date(now.getTime() + invitationLifetime),
      })
      .returning()
      .get();
    return { invitation: created, token };
  }

  /** Lists the invitations that can still be used. */
  list(): Invitation[] {
    return this.#db
      .select()
      .from(invitation)
      .where(gt(invitation.expiresAt, new Date()))
      .orderBy(desc(invitation.createdAt))
      .all();
  }

  find(token: string): Invitation | undefined {
    return this.#db.select().from(invitation).where(isValid(token)).get();
  }

  /** Remembers that the link was sent to this address. */
  recordDelivery(id: string, email: string): void {
    this.#db.update(invitation).set({ email }).where(eq(invitation.id, id)).run();
  }

  /** Returns false when there is no such invitation. */
  delete(id: string): boolean {
    return this.#db.delete(invitation).where(eq(invitation.id, id)).run().changes > 0;
  }

  /** Uses up an invitation. Returns undefined when it is no longer valid. */
  consume(token: string): Invitation | undefined {
    return this.#db.delete(invitation).where(isValid(token)).returning().get();
  }
}
