import { eq, schema, type Database } from '@smi/db';

const { passkey, session, twoFactor, user, verification } = schema;

/** What protects an account besides its password: authenticator application and passkeys. */
export class SecondFactorRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  /** Lists the accounts that have at least one passkey. */
  async passkeyOwners(): Promise<Set<string>> {
    const rows = await this.#db.selectDistinct({ userId: passkey.userId }).from(passkey);
    return new Set(rows.map(({ userId }) => userId));
  }

  /**
   * Removes everything, for someone who lost their device. That device is signed out with the
   * others.
   */
  reset(userId: string): Promise<void> {
    return this.#db.transaction(async (tx) => {
      await tx.delete(twoFactor).where(eq(twoFactor.userId, userId));
      await tx.delete(passkey).where(eq(passkey.userId, userId));
      await tx.delete(session).where(eq(session.userId, userId));
      // Sign-ins that wait for a code.
      await tx.delete(verification).where(eq(verification.value, userId));
      await tx
        .update(user)
        .set({ twoFactorEnabled: false, updatedAt: new Date() })
        .where(eq(user.id, userId));
    });
  }
}
