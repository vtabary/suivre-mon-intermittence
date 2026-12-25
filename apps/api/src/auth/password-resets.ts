import type { StoredUser, UserRepository } from '../repositories/users.ts';
import type { Auth } from './auth.ts';
import { createToken } from './token.ts';

/** Shorter than an invitation: the link gives access to the data of an existing account. */
export const passwordResetLifetime = 24 * 60 * 60 * 1000;

// Format expected by the route `/reset-password` of Better Auth.
const identifierOf = (token: string) => `reset-password:${token}`;

/**
 * Creates the links that the administrator hands over. Better Auth uses them up, like those that it
 * sends by e-mail, but does not let someone else ask for one.
 */
export class PasswordResets {
  readonly #auth: Auth;
  readonly #users: UserRepository;

  constructor(auth: Auth, users: UserRepository) {
    this.#auth = auth;
    this.#users = users;
  }

  /** Creates a link and returns its token, which cannot be read again. */
  async create(userId: string): Promise<{ token: string; expiresAt: Date }> {
    const { internalAdapter } = await this.#auth.$context;
    await this.#users.cancelLinks(userId);
    const token = createToken();
    const expiresAt = new Date(Date.now() + passwordResetLifetime);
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
    const user = await this.#users.findById(found.value);
    return user && { user, expiresAt: found.expiresAt };
  }
}
