import { emailSchema, type ErrorCode } from '@smi/schemas';
import type { BetterAuthPlugin, GenericEndpointContext, User } from 'better-auth';
import {
  APIError,
  createAuthMiddleware,
  getOAuthState,
  getSessionFromCtx,
  isAPIError,
} from 'better-auth/api';
import type { Emails } from '../email/emails.ts';
import type { Invitation, InvitationRepository } from '../repositories/invitations.ts';
import type { SettingsRepository } from '../repositories/settings.ts';
import type { UserRepository } from '../repositories/users.ts';
import { AttemptLimiter } from './attempt-limiter.ts';

const minute = 60 * 1000;

const refuse = (
  status: ConstructorParameters<typeof APIError>[0],
  code: ErrorCode | 'INVALID_CODE' | 'INVALID_EMAIL' | 'INVALID_PASSWORD',
  message: string,
) => new APIError(status, { code, message });

export interface RuleOptions {
  users: UserRepository;
  invitations: InvitationRepository;
  settings: SettingsRepository;
  emails?: Emails | undefined;
}

/** Finds the account whose sign-in waits for a code in this browser. */
async function findPendingUser(ctx: GenericEndpointContext) {
  const { createAuthCookie, internalAdapter, secret } = ctx.context;
  const identifier = await ctx.getSignedCookie(createAuthCookie('two_factor').name, secret);
  if (!identifier) return undefined;
  const found = await internalAdapter.findVerificationValue(identifier);
  return found && found.expiresAt > new Date() ? found.value : undefined;
}

/** Reads whose address a link confirms. The library checks its signature afterwards. */
function readHolder(token: unknown): unknown {
  try {
    const payload = Buffer.from(String(token).split('.')[1] ?? '', 'base64url').toString();
    return (JSON.parse(payload) as { userId?: unknown }).userId;
  } catch {
    return undefined;
  }
}

/** Rules of the application that Better Auth does not have. */
export function instanceRules({ users, invitations, settings, emails }: RuleOptions) {
  // The library would accept the same code again, for example from someone who saw it typed. It
  // does so for 90 seconds.
  const usedCodes = new AttemptLimiter(1, 2 * minute);

  async function onPasswordReset({ user }: { user: User }): Promise<void> {
    // Several links can be pending: none of them must outlive the change.
    await users.cancelLinks(user.id);
    emails?.alertPasswordChange(user);
  }

  /**
   * Throws unless this instance accepts a new account. Returns the invitation, if there is one,
   * after having read it or used it up.
   */
  async function requireAdmission(
    token: unknown,
    setting: 'openRegistration' | 'openOidcRegistration',
    action: 'find' | 'consume',
  ): Promise<Invitation | undefined> {
    if (typeof token === 'string') {
      const invitation = await invitations[action](token);
      if (invitation) return invitation;
      throw refuse('NOT_FOUND', 'INVALID_INVITATION', 'The invitation is no longer valid');
    }
    if ((await settings.read())[setting]) return undefined;
    throw refuse('FORBIDDEN', 'REGISTRATION_CLOSED', 'An invitation is required');
  }

  /** Runs just before an account is written, whether it comes from a form or from a provider. */
  async function admit(
    user: { email: string; emailVerified: boolean },
    ctx: GenericEndpointContext | null,
  ) {
    const { success, data: email } = emailSchema.safeParse(user.email);
    if (!success) throw refuse('BAD_REQUEST', 'INVALID_EMAIL', 'The address is not valid');
    // The application does not ask for a name nor a picture.
    const data = { name: '', image: null, role: 'member' };
    const isLocal = ctx?.path === '/sign-up/email';
    // A unique index refuses the second of two simultaneous administrators.
    if (isLocal && (await users.isEmpty())) return { data: { ...data, role: 'admin' } };

    const source = (isLocal ? ctx.body : await getOAuthState()) as Record<string, unknown> | null;
    const token = source?.['invitationToken'];
    const setting = isLocal ? 'openRegistration' : 'openOidcRegistration';
    // Reading it first would let two simultaneous requests use the same link.
    const invitation = await requireAdmission(token, setting, 'consume');
    // The link was in the mailbox of this address: it needs no other confirmation.
    const isProven = invitation?.email === email;
    return { data: { ...data, emailVerified: user.emailVerified || isProven } };
  }

  const before = createAuthMiddleware(async (ctx) => {
    const body = (ctx.body ?? {}) as Record<string, unknown>;

    switch (ctx.path) {
      case '/sign-up/email':
        // Checked again later, but strangers must not make the server compute slow hashes.
        if (!(await users.isEmpty())) {
          await requireAdmission(body['invitationToken'], 'openRegistration', 'find');
        }
        return;
      case '/sign-in/social':
      case '/link-social':
        // Only the exchange through the browser is protected by a state and a nonce.
        if (body['idToken']) throw refuse('BAD_REQUEST', 'INVALID_TOKEN', 'Not supported');
        return;
      case '/two-factor/verify-totp':
      case '/two-factor/verify-backup-code': {
        const session = await getSessionFromCtx(ctx);
        const userId = session?.user.id ?? (await findPendingUser(ctx));
        const isUsed =
          userId !== undefined && usedCodes.record(`${userId} ${String(body['code'])}`) > 0;
        if (isUsed) throw refuse('UNAUTHORIZED', 'INVALID_CODE', 'The code was already used');
        return;
      }
      case '/verify-email': {
        // A stranger who receives the link of a mistyped address must not be able to confirm it,
        // then to reset the password.
        const session = await getSessionFromCtx(ctx);
        if (session && session.user.id === readHolder(ctx.query?.['token'])) return;
        throw refuse('FORBIDDEN', 'INVALID_TOKEN', 'The link is for another account');
      }
      case '/delete-user': {
        const session = await getSessionFromCtx(ctx);
        // The library refuses a request without a session.
        if (!session) return;
        // Nobody could manage the instance any more, and the next visitor would take it over.
        if ((await users.findById(session.user.id))?.role === 'admin') {
          throw refuse('FORBIDDEN', 'ADMINISTRATOR_ACCOUNT', 'An administrator cannot leave');
        }
        // The library would be satisfied with a recent session, even when there is a password.
        if (!body['password'] && (await users.findPassword(session.user.id))) {
          throw refuse('BAD_REQUEST', 'INVALID_PASSWORD', 'The password is required');
        }
        return;
      }
    }
  });

  const after = createAuthMiddleware(async (ctx) => {
    const { returned, session } = ctx.context;
    if (isAPIError(returned)) return;
    if (ctx.path === '/change-password' && session) {
      await users.cancelLinks(session.user.id);
      emails?.alertPasswordChange(session.user);
    }
    if (ctx.path === '/admin/ban-user') {
      await users.cancelLinks(String((ctx.body as { userId?: unknown }).userId));
    }
  });

  return {
    id: 'instance-rules',
    init: () => ({
      options: {
        databaseHooks: { user: { create: { before: admit } } },
        emailAndPassword: { enabled: true, onPasswordReset },
        // The foreign keys delete the personal data. The links have none.
        user: { deleteUser: { enabled: true, afterDelete: ({ id }) => users.cancelLinks(id) } },
      },
    }),
    hooks: {
      before: [{ matcher: () => true, handler: before }],
      after: [{ matcher: () => true, handler: after }],
    },
  } satisfies BetterAuthPlugin;
}
