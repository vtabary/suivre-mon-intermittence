import { emailSchema, type Account, type ErrorCode, type SessionState } from '@smi/schemas';
import type { BetterAuthPlugin, GenericEndpointContext, User } from 'better-auth';
import {
  APIError,
  createAuthEndpoint,
  createAuthMiddleware,
  getOAuthState,
  getSessionFromCtx,
  isAPIError,
} from 'better-auth/api';
import { z } from 'zod';
import type { Emails } from '../email/emails.ts';
import type { InvitationRepository } from '../repositories/invitations.ts';
import type { SettingsRepository } from '../repositories/settings.ts';
import type { UserRepository } from '../repositories/users.ts';
import { AttemptLimiter } from './attempt-limiter.ts';
import { networkHeader } from './library.ts';

const minute = 60 * 1000;

/** Requests that ask for the password again. An unattended device must not allow guessing it. */
const passwordPaths = [
  '/change-password',
  '/confirm-password',
  '/two-factor/enable',
  '/two-factor/disable',
  '/two-factor/generate-backup-codes',
];

type LibraryErrorCode =
  'INVALID_CODE' | 'INVALID_EMAIL' | 'INVALID_PASSWORD' | 'FAILED_TO_UNLINK_LAST_ACCOUNT';

const refuse = (
  status: ConstructorParameters<typeof APIError>[0],
  code: ErrorCode | LibraryErrorCode,
  message: string,
) => new APIError(status, { code, message });

const tooManyAttempts = () => refuse('TOO_MANY_REQUESTS', 'TOO_MANY_ATTEMPTS', 'Too many attempts');

export interface RuleOptions {
  users: UserRepository;
  invitations: InvitationRepository;
  settings: SettingsRepository;
  emails?: Emails | undefined;
}

export const toAccount = (user: {
  id: string;
  email: string;
  role?: string | null | undefined;
  emailVerified: boolean;
}): Account => ({
  id: user.id,
  email: user.email,
  // The least powerful one, should the role ever be missing.
  role: user.role === 'admin' ? 'admin' : 'member',
  emailConfirmed: user.emailVerified,
});

/** Finds the sign-in of this browser that waits for a code. */
async function findPendingSignIn(ctx: GenericEndpointContext) {
  const { createAuthCookie, internalAdapter, secret } = ctx.context;
  const identifier = await ctx.getSignedCookie(createAuthCookie('two_factor').name, secret);
  if (!identifier) return undefined;
  const found = await internalAdapter.findVerificationValue(identifier);
  return found && found.expiresAt > new Date() ? { identifier, userId: found.value } : undefined;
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
  // Counted per network too: a stranger cannot lock the owner of an account out.
  const signIns = new AttemptLimiter(5, 15 * minute);
  const passwords = new AttemptLimiter(5, 15 * minute);
  // The library would accept the same code again, for example from someone who saw it typed. It
  // does so for 90 seconds.
  const usedCodes = new AttemptLimiter(1, 2 * minute);
  /** Sessions that can add a passkey, until this time. */
  const confirmations = new Map<string, number>();

  const signInKey = (source: { headers?: Headers | undefined } | undefined, email: string) =>
    `${source?.headers?.get(networkHeader) ?? ''} ${email.toLowerCase()}`;

  async function onPasswordReset({ user }: { user: User }, request?: Request): Promise<void> {
    // Several links can be pending: none of them must outlive the change.
    users.cancelLinks(user.id);
    // The attempts with the forgotten password must not block the new one.
    signIns.reset(signInKey(request, user.email));
    emails?.alertPasswordChange(user);
    return Promise.resolve();
  }

  /** Throws unless this instance accepts a new account. */
  function requireAdmission(
    token: unknown,
    setting: 'openRegistration' | 'openOidcRegistration',
  ): void {
    if (typeof token === 'string') {
      if (invitations.find(token)) return;
      throw refuse('NOT_FOUND', 'INVALID_INVITATION', 'The invitation is no longer valid');
    }
    if (settings.read()[setting]) return;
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
    if (isLocal && users.isEmpty()) return { data: { ...data, role: 'admin' } };

    const source = (isLocal ? ctx.body : await getOAuthState()) as Record<string, unknown> | null;
    const token = source?.['invitationToken'];
    requireAdmission(token, isLocal ? 'openRegistration' : 'openOidcRegistration');
    // The link was in the mailbox of this address: it needs no other confirmation.
    const isProven = typeof token === 'string' && invitations.consume(token)?.email === email;
    return { data: { ...data, emailVerified: user.emailVerified || isProven } };
  }

  const before = createAuthMiddleware(async (ctx) => {
    const body = (ctx.body ?? {}) as Record<string, unknown>;

    if (passwordPaths.includes(ctx.path)) {
      const session = await getSessionFromCtx(ctx);
      if (session && passwords.record(session.user.id) > 0) throw tooManyAttempts();
    }
    switch (ctx.path) {
      case '/sign-up/email':
        // Checked again later, but strangers must not make the server compute slow hashes.
        if (!users.isEmpty()) requireAdmission(body['invitationToken'], 'openRegistration');
        return;
      case '/sign-in/email':
        // Counted before the check, so that simultaneous attempts are limited too.
        if (signIns.record(signInKey(ctx, String(body['email']))) > 0) throw tooManyAttempts();
        return;
      case '/sign-in/social':
      case '/link-social':
        // Only the exchange through the browser is protected by a state and a nonce.
        if (body['idToken']) throw refuse('BAD_REQUEST', 'INVALID_TOKEN', 'Not supported');
        return;
      case '/change-password':
        return { context: { body: { ...body, revokeOtherSessions: true } } };
      case '/two-factor/verify-totp':
      case '/two-factor/verify-backup-code': {
        const session = await getSessionFromCtx(ctx);
        const userId = session?.user.id ?? (await findPendingSignIn(ctx))?.userId;
        const isUsed =
          userId !== undefined && usedCodes.record(`${userId} ${String(body['code'])}`) > 0;
        if (isUsed) throw refuse('UNAUTHORIZED', 'INVALID_CODE', 'The code was already used');
        // A trusted device would no longer be asked for a code.
        return { context: { body: { ...body, trustDevice: false } } };
      }
      case '/passkey/generate-register-options': {
        // A passkey outlives the session: an unattended device must not be enough to add one.
        const session = await getSessionFromCtx(ctx);
        if (!session || users.findPassword(session.user.id) === undefined) return;
        const until = confirmations.get(session.session.id) ?? 0;
        confirmations.delete(session.session.id);
        if (until > Date.now()) return;
        throw refuse('FORBIDDEN', 'INVALID_PASSWORD', 'The password must be confirmed');
      }
      case '/verify-email': {
        // A stranger who receives the link of a mistyped address must not be able to confirm it,
        // then to reset the password.
        const session = await getSessionFromCtx(ctx);
        if (session && session.user.id === readHolder(ctx.query?.['token'])) return;
        throw refuse('FORBIDDEN', 'INVALID_TOKEN', 'The link is for another account');
      }
      case '/unlink-account': {
        const session = await getSessionFromCtx(ctx);
        const password = session && users.findPassword(session.user.id);
        if (!session || (password && password.id !== body['accountId'])) return;
        throw refuse('CONFLICT', 'FAILED_TO_UNLINK_LAST_ACCOUNT', 'A password is required');
      }
    }
    return;
  });

  const after = createAuthMiddleware(async (ctx) => {
    const { returned, session } = ctx.context;
    const error = isAPIError(returned) ? returned : undefined;
    const body = (ctx.body ?? {}) as Record<string, unknown>;

    // The library only says that an account is disabled to someone who knows the password.
    if (ctx.path === '/sign-in/email' && (!error || error.body?.code === 'BANNED_USER')) {
      signIns.reset(signInKey(ctx, String(body['email'])));
    }
    if (error) return;
    if (session && passwordPaths.includes(ctx.path)) passwords.reset(session.user.id);
    switch (ctx.path) {
      case '/change-password':
        if (!session) return;
        users.cancelLinks(session.user.id);
        emails?.alertPasswordChange(session.user);
        return;
      case '/admin/ban-user':
        users.cancelLinks(String(body['userId']));
        return;
      case '/sign-out': {
        // Also gives up the sign-in that waits for a code.
        const pending = await findPendingSignIn(ctx);
        if (pending) {
          await ctx.context.internalAdapter.deleteVerificationByIdentifier(pending.identifier);
        }
      }
    }
  });

  return {
    id: 'instance-rules',
    init: () => ({
      options: {
        databaseHooks: { user: { create: { before: admit } } },
        emailAndPassword: { enabled: true, onPasswordReset },
      },
    }),
    hooks: {
      before: [{ matcher: () => true, handler: before }],
      after: [{ matcher: () => true, handler: after }],
    },
    endpoints: {
      /** Tells the interface which page to open first. */
      sessionState: createAuthEndpoint(
        '/session-state',
        { method: 'GET' },
        async (ctx): Promise<SessionState> => {
          const found = await getSessionFromCtx(ctx);
          if (found && !found.user['banned']) {
            return { status: 'signed-in', account: toAccount(found.user) };
          }
          // The browser asks again when someone comes back from their authenticator application.
          if (await findPendingSignIn(ctx)) return { status: 'two-factor-required' };
          return { status: users.isEmpty() ? 'setup-required' : 'signed-out' };
        },
      ),
      /** Allows adding a passkey during the next minutes. */
      confirmPassword: createAuthEndpoint(
        '/confirm-password',
        { method: 'POST', body: z.object({ password: z.string() }) },
        async (ctx) => {
          const found = await getSessionFromCtx(ctx);
          const hash = found && users.findPassword(found.user.id)?.password;
          const { password } = ctx.body;
          if (!hash || !(await ctx.context.password.verify({ hash, password }))) {
            throw refuse('BAD_REQUEST', 'INVALID_PASSWORD', 'Wrong password');
          }
          confirmations.set(found.session.id, Date.now() + 5 * minute);
          return { status: true };
        },
      ),
    },
  } satisfies BetterAuthPlugin;
}
