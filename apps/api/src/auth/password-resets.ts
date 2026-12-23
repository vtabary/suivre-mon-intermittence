import type { StoredUser, UserRepository } from '../repositories/users.ts';
import type { Auth } from './auth.ts';
import { createToken } from './token.ts';

/** Shorter than an invitation: the link gives access to the data of an existing account. */
export const passwordResetLifetime = 24 * 60 * 60 * 1000;

// Format expected by the `resetPassword` function of Better Auth.
const identifierOf = (token: string) => `reset-password:${token}`;

/**
 * Creates the links that the administrator hands over, or that are sent by e-mail. Better Auth uses
 * them up, but its own way of creating them does not allow either.
 */
export class PasswordResets {
  readonly #auth: Auth;
  readonly #users: UserRepository;

  constructor(auth: Auth, users: UserRepository) {
    this.#auth = auth;
    this.#users = users;
  }

  /**
   * Creates a link and returns its token, which cannot be read again. The previous links still
   * work: a stranger who asks for an e-mail must not cancel the one that its holder is using.
   */
  async create(userId: string, lifetime: number): Promise<{ token: string; expiresAt: Date }> {
    const { internalAdapter } = await this.#auth.$context;
    const token = createToken();
    const expiresAt = new Date(Date.now() + lifetime);
    await internalAdapter.createVerificationValue({
      identifier: identifierOf(token),
      value: userId,
      expiresAt,
    });
    return { token, expiresAt };
  }

  async find(token: string): Promise<{ user: StoredUser; expiresAt: Date } | undefined> {
    const { internalAdapter } = await this.#auth.$context;
    const found = await internalAdapter.findVerificationValue(identifierOf(token));
    // The library accepts a link until the very end of its last millisecond.
    if (!found || found.expiresAt < new Date()) return undefined;
    const user = this.#users.findById(found.value);
    return user && { user, expiresAt: found.expiresAt };
  }
}
