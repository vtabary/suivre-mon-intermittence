import { randomUUID } from 'node:crypto';
import { and, desc, eq, gt, lte, schema, type Database } from '@smi/db';
import { createToken, hashToken } from '../auth/token.ts';
import { insertUser, type StoredUser } from './users.ts';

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

  /** Uses up an invitation that is still valid. Returns false when it no longer is. */
  consume(id: string): boolean {
    const isPending = and(eq(invitation.id, id), gt(invitation.expiresAt, new Date()));
    return this.#db.delete(invitation).where(isPending).run().changes > 0;
  }

  /** Creates the account of the guest and uses up the invitation, or changes nothing. */
  redeem(
    token: string,
    email: string,
    passwordHash: string,
  ): StoredUser | 'invalid_invitation' | 'email_taken' {
    // Nothing can run between the checks and the changes, even with simultaneous requests.
    return this.#db.transaction(
      (tx) => {
        const found = tx.select().from(invitation).where(isValid(token)).get();
        if (!found) return 'invalid_invitation';
        // The link was in the mailbox of this address: it needs no other confirmation.
        const emailVerified = found.email === email;
        const created = insertUser(tx, email, passwordHash, 'member', emailVerified);
        // The invitation remains valid, to try again with another address.
        if (!created) return 'email_taken';
        tx.delete(invitation).where(eq(invitation.id, found.id)).run();
        return created;
      },
      { behavior: 'immediate' },
    );
  }
}
