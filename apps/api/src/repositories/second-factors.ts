import { and, asc, eq, schema, type Database } from '@smi/db';

const { passkey, session, twoFactor, user, verification } = schema;

export type StoredPasskey = typeof passkey.$inferSelect;

/** What protects an account besides its password: authenticator application and passkeys. */
export class SecondFactorRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  listPasskeys(userId: string): StoredPasskey[] {
    return this.#db
      .select()
      .from(passkey)
      .where(eq(passkey.userId, userId))
      .orderBy(asc(passkey.createdAt))
      .all();
  }

  /** Returns false when the account has no such passkey. */
  deletePasskey(userId: string, id: string): boolean {
    const { changes } = this.#db
      .delete(passkey)
      .where(and(eq(passkey.id, id), eq(passkey.userId, userId)))
      .run();
    return changes > 0;
  }

  /** Lists the accounts that have at least one passkey. */
  passkeyOwners(): Set<string> {
    const rows = this.#db.selectDistinct({ userId: passkey.userId }).from(passkey).all();
    return new Set(rows.map(({ userId }) => userId));
  }

  /**
   * Removes everything, for someone who lost their device. That device is signed out with the
   * others.
   */
  reset(userId: string): void {
    this.#db.transaction(
      (tx) => {
        tx.delete(twoFactor).where(eq(twoFactor.userId, userId)).run();
        tx.delete(passkey).where(eq(passkey.userId, userId)).run();
        tx.delete(session).where(eq(session.userId, userId)).run();
        // Sign-ins that wait for a code.
        tx.delete(verification).where(eq(verification.value, userId)).run();
        tx.update(user)
          .set({ twoFactorEnabled: false, updatedAt: new Date() })
          .where(eq(user.id, userId))
          .run();
      },
      { behavior: 'immediate' },
    );
  }
}
