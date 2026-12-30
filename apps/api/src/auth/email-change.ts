import { emailChangesPerHour, emailSchema } from '@smi/schemas';
import type { GenericEndpointContext } from 'better-auth';
import { getSessionFromCtx } from 'better-auth/api';
import type { Emails } from '../email/emails.ts';
import type { UserRepository } from '../repositories/users.ts';
import { AttemptLimiter } from './attempt-limiter.ts';
import { readLinkToken } from './link-token.ts';
import { verifyPassword } from './password.ts';
import { refuse } from './refusal.ts';

interface EmailChangeOptions {
  users: UserRepository;
  emails?: Emails | undefined;
}

/**
 * Rules around the change of an address. With a mail server, the library sends a link to the new
 * address, and changes nothing until it is opened. Without one, it changes the address at once.
 */
export function emailChangeRules({ users, emails }: EmailChangeOptions) {
  // The messages go to any address: nobody must be able to fill the mailbox of someone else.
  const requestsPerAccount = new AttemptLimiter(emailChangesPerHour, 60 * 60 * 1000);

  const isTaken = async (ctx: GenericEndpointContext, email: string) =>
    (await ctx.context.internalAdapter.findUserByEmail(email)) !== null;

  const alreadyTaken = () =>
    refuse(
      'UNPROCESSABLE_ENTITY',
      'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
      'Another account has this address',
    );

  /** The library is satisfied with a session, but the address opens the way to the password. */
  async function requireProof(
    ctx: GenericEndpointContext,
    userId: string,
    signedInAt: Date,
    password: unknown,
  ): Promise<void> {
    const stored = await users.findPassword(userId);
    if (stored?.password) {
      if (typeof password === 'string' && (await verifyPassword(password, stored.password))) return;
      throw refuse('BAD_REQUEST', 'INVALID_PASSWORD', 'The password is required');
    }
    if (Date.now() - signedInAt.getTime() < ctx.context.sessionConfig.freshAge * 1000) return;
    throw refuse('FORBIDDEN', 'SESSION_NOT_FRESH', 'A recent sign-in is required');
  }

  return {
    /** Runs before the library handles the request of someone who wants another address. */
    async beforeRequest(ctx: GenericEndpointContext): Promise<void> {
      const session = await getSessionFromCtx(ctx);
      // The library refuses a request without a session.
      if (!session) return;
      const { user } = session;
      const body = (ctx.body ?? {}) as Record<string, unknown>;
      const { success, data: email } = emailSchema.safeParse(body['newEmail']);
      if (!success) throw refuse('BAD_REQUEST', 'INVALID_EMAIL', 'The address is not valid');
      await requireProof(ctx, user.id, new Date(session.session.createdAt), body['password']);
      if (email === user.email) {
        throw refuse('BAD_REQUEST', 'EMAIL_UNCHANGED', 'The account already has this address');
      }

      if (emails) {
        if (requestsPerAccount.record(user.id) === 0) return;
        throw refuse('TOO_MANY_REQUESTS', 'TOO_MANY_EMAIL_CHANGES', 'Too many requests');
      }
      // With a mail server, the library says nothing and sends nothing: the answer must not
      // reveal who has an account. Here, the person would believe that the address has changed.
      if (await isTaken(ctx, email)) throw alreadyTaken();
      // The library only changes an address at once when it is not confirmed. The new one will not
      // be, and only the messages depend on it.
      if (user.emailVerified) {
        await ctx.context.internalAdapter.updateUser(user.id, { emailVerified: false });
        user.emailVerified = false;
      }
    },

    /** Runs after a request that was accepted. */
    async afterRequest(userId: string): Promise<void> {
      if (!emails) await users.cancelLinks(userId);
    },

    /** Runs before a link is used, whether it confirms the address or replaces it. */
    async beforeLink(ctx: GenericEndpointContext, token: unknown): Promise<void> {
      const session = await getSessionFromCtx(ctx);
      const link = readLinkToken(token);
      // A stranger who receives the link of a mistyped address must not be able to confirm it,
      // then to reset the password. A link also stops working once the address has changed.
      if (!session || session.user.id !== link?.userId || session.user.email !== link.email) {
        throw refuse('FORBIDDEN', 'INVALID_TOKEN', 'The link is for another account');
      }
      // Someone can have taken it since the link was sent.
      if (link.updateTo !== undefined && (await isTaken(ctx, link.updateTo))) throw alreadyTaken();
    },

    /** Runs after a link was used. */
    async afterLink(ctx: GenericEndpointContext, token: unknown, returned: unknown): Promise<void> {
      const link = readLinkToken(token);
      if (link?.updateTo === undefined) return;
      const { userId, email } = link;
      // The library keeps the state of the previous address, but the link was in the new mailbox.
      const { user } = returned as { user: { emailVerified: boolean } };
      if (!user.emailVerified) {
        await ctx.context.internalAdapter.updateUser(userId, { emailVerified: true });
      }
      // Whoever reads the previous mailbox must not be able to choose a password.
      await users.cancelLinks(userId);
      emails?.alertEmailChange({ email, emailVerified: user.emailVerified });
    },
  };
}
