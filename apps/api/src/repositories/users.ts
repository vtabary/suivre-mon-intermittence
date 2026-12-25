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

  async isEmpty(): Promise<boolean> {
    const found = await this.#db.select({ id: user.id }).from(user).limit(1);
    return found.length === 0;
  }

  async findById(id: string): Promise<StoredUser | undefined> {
    const [found] = await this.#db.select().from(user).where(eq(user.id, id));
    return found;
  }

  async list(): Promise<StoredUser[]> {
    return this.#db.select().from(user).orderBy(asc(user.createdAt));
  }

  /** Finds how an account signs in with a provider. */
  async findIdentity(userId: string, providerId: string): Promise<Identity | undefined> {
    const [found] = await this.#db
      .select()
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, providerId)));
    return found;
  }

  findPassword(userId: string): Promise<Identity | undefined> {
    return this.findIdentity(userId, 'credential');
  }

  /**
   * Cancels the links that reset the password, and the sign-ins that wait for a code. The library
   * hashes their identifiers, but their value is the identifier of the user.
   */
  async cancelLinks(userId: string): Promise<void> {
    await this.#db.delete(verification).where(eq(verification.value, userId));
  }
}
