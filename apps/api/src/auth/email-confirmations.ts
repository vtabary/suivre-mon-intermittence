import type { UserRepository } from '../repositories/users.ts';
import type { Auth } from './auth.ts';
import { createToken } from './token.ts';

export const emailConfirmationLifetime = 24 * 60 * 60 * 1000;

const identifierOf = (token: string) => `email-confirmation:${token}`;

/** Different from the value of a password reset, which must not cancel this link. */
const valueOf = ({ id, email }: { id: string; email: string }) => `${id} ${email}`;

/**
 * Creates and checks the links that confirm an address. They only work for someone signed in to
 * the account: a stranger who receives the link of a mistyped address must not be able to confirm
 * it, then to reset the password.
 */
export class EmailConfirmations {
  readonly #auth: Auth;
  readonly #users: UserRepository;

  constructor(auth: Auth, users: UserRepository) {
    this.#auth = auth;
    this.#users = users;
  }

  /** Returns the token of a new link. The previous ones still work. */
  async create(user: { id: string; email: string }): Promise<string> {
    const { internalAdapter } = await this.#auth.$context;
    const token = createToken();
    await internalAdapter.createVerificationValue({
      identifier: identifierOf(token),
      value: valueOf(user),
      expiresAt: new Date(Date.now() + emailConfirmationLifetime),
    });
    return token;
  }

  /** Returns false when the link is not valid for this account. */
  async confirm(user: { id: string; email: string }, token: string): Promise<boolean> {
    const { internalAdapter } = await this.#auth.$context;
    const found = await internalAdapter.findVerificationValue(identifierOf(token));
    if (!found || found.expiresAt <= new Date() || found.value !== valueOf(user)) return false;
    this.#users.confirmEmail(user.id);
    this.#users.cancelLinks(valueOf(user));
    return true;
  }
}
