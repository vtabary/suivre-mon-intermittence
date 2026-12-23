import { and, eq, gt, lte, schema, type Database } from '@smi/db';
import { createToken, hashToken } from '../auth/token.ts';
import type { User } from './users.ts';

const { passwordReset, session, user } = schema;

/** Shorter than an invitation: the link gives access to the data of an existing account. */
export const passwordResetLifetime = 24 * 60 * 60 * 1000;

const isValid = (token: string) =>
  and(eq(passwordReset.tokenHash, hashToken(token)), gt(passwordReset.expiresAt, new Date()));

export class PasswordResetRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  /** Replaces the link of the account and returns its token, which cannot be read again. */
  create(userId: string): { token: string; expiresAt: Date } {
    const now = new Date();
    this.#db.delete(passwordReset).where(lte(passwordReset.expiresAt, now)).run();
    const token = createToken();
    const values = {
      tokenHash: hashToken(token),
      expiresAt: new Date(now.getTime() + passwordResetLifetime),
    };
    this.#db
      .insert(passwordReset)
      .values({ userId, ...values })
      .onConflictDoUpdate({ target: passwordReset.userId, set: values })
      .run();
    return { token, expiresAt: values.expiresAt };
  }

  find(token: string): { email: string; expiresAt: Date } | undefined {
    return this.#db
      .select({ email: user.email, expiresAt: passwordReset.expiresAt })
      .from(passwordReset)
      .innerJoin(user, eq(user.id, passwordReset.userId))
      .where(isValid(token))
      .get();
  }

  /** Changes the password, uses up the link and signs out every device, or changes nothing. */
  redeem(token: string, passwordHash: string): User | undefined {
    // Nothing can run between the check and the changes, even with simultaneous requests.
    return this.#db.transaction(
      (tx) => {
        const found = tx.select().from(passwordReset).where(isValid(token)).get();
        if (!found) return undefined;
        const { userId } = found;
        tx.delete(passwordReset).where(eq(passwordReset.userId, userId)).run();
        tx.delete(session).where(eq(session.userId, userId)).run();
        return tx.update(user).set({ passwordHash }).where(eq(user.id, userId)).returning().get();
      },
      { behavior: 'immediate' },
    );
  }
}
