import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { and, desc, eq, gt, lte, ne, schema, type Database } from '@smi/db';
import type { User } from './users.ts';

const { session, user } = schema;

export type Session = typeof session.$inferSelect;

/** A session ends when it has not been used for this long. */
export const sessionLifetime = 30 * 24 * 60 * 60 * 1000;

// Avoids writing to the database on every request.
const renewalInterval = 60 * 60 * 1000;

// The token is random and long: unlike a password, a fast hash is enough to protect it.
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export class SessionRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  /** Opens a session and returns its token, which cannot be read again afterwards. */
  create(userId: string, userAgent: string | undefined): string {
    const now = new Date();
    this.#db.delete(session).where(lte(session.expiresAt, now)).run();
    const token = randomBytes(32).toString('base64url');
    this.#db
      .insert(session)
      .values({
        id: randomUUID(),
        tokenHash: hashToken(token),
        userId,
        userAgent: userAgent?.slice(0, 300) ?? null,
        createdAt: now,
        lastSeenAt: now,
        expiresAt: new Date(now.getTime() + sessionLifetime),
      })
      .run();
    return token;
  }

  /** Finds a valid session and extends it. `renewed` tells that its cookie must be sent again. */
  use(token: string): { session: Session; user: User; renewed: boolean } | undefined {
    const now = new Date();
    const found = this.#db
      .select({ session, user })
      .from(session)
      .innerJoin(user, eq(user.id, session.userId))
      .where(and(eq(session.tokenHash, hashToken(token)), gt(session.expiresAt, now)))
      .get();
    if (!found) return undefined;

    const renewed = now.getTime() - found.session.lastSeenAt.getTime() >= renewalInterval;
    if (renewed) {
      this.#db
        .update(session)
        .set({ lastSeenAt: now, expiresAt: new Date(now.getTime() + sessionLifetime) })
        .where(eq(session.id, found.session.id))
        .run();
    }
    return { ...found, renewed };
  }

  list(userId: string): Session[] {
    return this.#db
      .select()
      .from(session)
      .where(and(eq(session.userId, userId), gt(session.expiresAt, new Date())))
      .orderBy(desc(session.lastSeenAt))
      .all();
  }

  deleteByToken(token: string): void {
    this.#db
      .delete(session)
      .where(eq(session.tokenHash, hashToken(token)))
      .run();
  }

  /** Returns false when the account has no such session. */
  delete(userId: string, id: string): boolean {
    const { changes } = this.#db
      .delete(session)
      .where(and(eq(session.userId, userId), eq(session.id, id)))
      .run();
    return changes > 0;
  }

  deleteOthers(userId: string, keptId: string): void {
    this.#db
      .delete(session)
      .where(and(eq(session.userId, userId), ne(session.id, keptId)))
      .run();
  }
}
