import { and, asc, eq, schema, type Database } from '@smi/db';

const { account, user, verification } = schema;

export type StoredUser = typeof user.$inferSelect;
type Identity = typeof account.$inferSelect;

/** Reads what Better Auth does not give, and cancels links. The library writes the accounts. */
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

  list(): StoredUser[] {
    return this.#db.select().from(user).orderBy(asc(user.createdAt)).all();
  }

  /** Finds how an account signs in with a provider. */
  findIdentity(userId: string, providerId: string): Identity | undefined {
    return this.#db
      .select()
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, providerId)))
      .get();
  }

  findPassword(userId: string): Identity | undefined {
    return this.findIdentity(userId, 'credential');
  }

  /**
   * Cancels the links that reset the password, and the sign-ins that wait for a code. The library
   * hashes their identifiers, but their value is the identifier of the user.
   */
  cancelLinks(userId: string): void {
    this.#db.delete(verification).where(eq(verification.value, userId)).run();
  }
}
