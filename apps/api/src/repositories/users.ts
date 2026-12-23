import { randomUUID } from 'node:crypto';
import { and, asc, eq, ne, schema, type Database } from '@smi/db';

const { passwordReset, session, user } = schema;

export type User = typeof user.$inferSelect;

export class UserRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  isEmpty(): boolean {
    return this.#db.select({ id: user.id }).from(user).limit(1).get() === undefined;
  }

  findById(id: string): User | undefined {
    return this.#db.select().from(user).where(eq(user.id, id)).get();
  }

  findByEmail(email: string): User | undefined {
    return this.#db.select().from(user).where(eq(user.email, email)).get();
  }

  /** Creates the administrator, or returns undefined if an account already exists. */
  createFirst(email: string, passwordHash: string): User | undefined {
    // Nothing can run between the check and the insertion, even with simultaneous requests.
    return this.#db.transaction(
      (tx) => {
        if (tx.select({ id: user.id }).from(user).limit(1).get()) return undefined;
        return tx
          .insert(user)
          .values({ id: randomUUID(), email, passwordHash, role: 'admin', createdAt: new Date() })
          .returning()
          .get();
      },
      { behavior: 'immediate' },
    );
  }

  /** Creates an ordinary account, or returns undefined if the address is already used. */
  createMember(email: string, passwordHash: string): User | undefined {
    return this.#db
      .insert(user)
      .values({ id: randomUUID(), email, passwordHash, role: 'member', createdAt: new Date() })
      .onConflictDoNothing({ target: user.email })
      .returning()
      .get();
  }

  list(): User[] {
    return this.#db.select().from(user).orderBy(asc(user.createdAt)).all();
  }

  /** Disabling an account also signs out its devices and cancels its password reset link. */
  setDisabled(userId: string, disabled: boolean): void {
    this.#db.transaction((tx) => {
      tx.update(user).set({ disabled }).where(eq(user.id, userId)).run();
      if (!disabled) return;
      tx.delete(session).where(eq(session.userId, userId)).run();
      tx.delete(passwordReset).where(eq(passwordReset.userId, userId)).run();
    });
  }

  /** Changes the password and signs out every other session of the account. */
  changePassword(userId: string, passwordHash: string, keptSessionId: string): void {
    this.#db.transaction((tx) => {
      tx.update(user).set({ passwordHash }).where(eq(user.id, userId)).run();
      tx.delete(passwordReset).where(eq(passwordReset.userId, userId)).run();
      tx.delete(session)
        .where(and(eq(session.userId, userId), ne(session.id, keptSessionId)))
        .run();
    });
  }
}
