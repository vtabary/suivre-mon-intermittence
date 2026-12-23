import { randomUUID } from 'node:crypto';
import { and, asc, eq, isNotNull, schema, type Database } from '@smi/db';

const { account, user, verification } = schema;

export type StoredUser = typeof user.$inferSelect;
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * Creates an account that signs in with a password, or returns undefined if the address is already
 * used. The rows are those that Better Auth would write: its own sign-up cannot run in the same
 * transaction as the use of an invitation.
 */
export function insertUser(
  tx: Transaction,
  email: string,
  passwordHash: string,
  role: StoredUser['role'],
  emailVerified = false,
): StoredUser | undefined {
  const now = new Date();
  const dates = { createdAt: now, updatedAt: now };
  const created = tx
    .insert(user)
    .values({ id: randomUUID(), email, emailVerified, role, ...dates })
    .onConflictDoNothing({ target: user.email })
    .returning()
    .get() as StoredUser | undefined;
  if (!created) return undefined;
  tx.insert(account)
    .values({
      id: randomUUID(),
      providerId: 'credential',
      accountId: created.id,
      userId: created.id,
      password: passwordHash,
      ...dates,
    })
    .run();
  return created;
}

export class UserRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  isEmpty(): boolean {
    return this.#db.select({ id: user.id }).from(user).limit(1).get() === undefined;
  }

  findById(id: string): StoredUser | undefined {
    return this.#db.select().from(user).where(eq(user.id, id)).get();
  }

  /** The address must be in lower case. */
  findByEmail(email: string): StoredUser | undefined {
    return this.#db.select().from(user).where(eq(user.email, email)).get();
  }

  confirmEmail(id: string): void {
    this.#db
      .update(user)
      .set({ emailVerified: true, updatedAt: new Date() })
      .where(eq(user.id, id))
      .run();
  }

  list(): StoredUser[] {
    return this.#db.select().from(user).orderBy(asc(user.createdAt)).all();
  }

  /** Creates the administrator, or returns undefined if an account already exists. */
  createFirst(email: string, passwordHash: string): StoredUser | undefined {
    // Nothing can run between the check and the insertion, even with simultaneous requests.
    return this.#db.transaction(
      (tx) => {
        if (tx.select({ id: user.id }).from(user).limit(1).get()) return undefined;
        return insertUser(tx, email, passwordHash, 'admin');
      },
      { behavior: 'immediate' },
    );
  }

  /** Creates an ordinary account, or returns undefined if the address is already used. */
  createMember(email: string, passwordHash: string): StoredUser | undefined {
    return this.#db.transaction((tx) => insertUser(tx, email, passwordHash, 'member'), {
      behavior: 'immediate',
    });
  }

  /** Lists the providers with which the account can sign in. */
  signInProviders(userId: string): string[] {
    return this.#db
      .select({ providerId: account.providerId })
      .from(account)
      .where(eq(account.userId, userId))
      .all()
      .map(({ providerId }) => providerId);
  }

  /** Returns false, and changes nothing, when the account could no longer sign in. */
  unlinkProvider(userId: string, providerId: string): boolean {
    return this.#db.transaction(
      (tx) => {
        const password = tx
          .select({ id: account.id })
          .from(account)
          .where(and(eq(account.userId, userId), isNotNull(account.password)))
          .get();
        if (!password) return false;
        tx.delete(account)
          .where(and(eq(account.userId, userId), eq(account.providerId, providerId)))
          .run();
        return true;
      },
      { behavior: 'immediate' },
    );
  }

  /**
   * Cancels pending links, whose identifiers are hashed by the library. The identifier of a user
   * is the value of the links that reset their password.
   */
  cancelLinks(value: string): void {
    this.#db.delete(verification).where(eq(verification.value, value)).run();
  }
}
