import {
  invitationCheckRequestSchema,
  setupRequestSchema,
  signInRequestSchema,
  signUpRequestSchema,
  type InvitationCheck,
  type SessionState,
} from '@smi/schemas';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AttemptLimiter, networkOf, tooManyAttempts } from '../auth/attempt-limiter.ts';
import type { Auth } from '../auth/auth.ts';
import { authenticate } from '../auth/guard.ts';
import { callLibrary } from '../auth/library.ts';
import { hashPassword } from '../auth/password.ts';
import { signIn, toAccount } from '../auth/sign-in.ts';
import type { TwoFactor } from '../auth/two-factor.ts';
import type { Emails } from '../email/emails.ts';
import { HttpError, invalidInvitation, parseBody } from '../http.ts';
import type { InvitationRepository } from '../repositories/invitations.ts';
import type { SettingsRepository } from '../repositories/settings.ts';
import type { UserRepository } from '../repositories/users.ts';

const attemptDuration = 15 * 60 * 1000;

/** Registers the routes that work without a session: first launch, sign-up, sign-in and sign-out. */
export function registerSessionRoutes(
  app: FastifyInstance,
  auth: Auth,
  users: UserRepository,
  invitations: InvitationRepository,
  settings: SettingsRepository,
  twoFactor: TwoFactor,
  emails: Emails | undefined,
): void {
  // The account is counted per network: a stranger cannot lock its owner out.
  const accountAttempts = new AttemptLimiter(5, attemptDuration);
  const networkAttempts = new AttemptLimiter(30, attemptDuration);
  // Holding a link must not allow finding out which addresses have an account.
  const invitationAttempts = new AttemptLimiter(10, attemptDuration);
  // Same reason, and strangers must not fill the database either.
  const registrationAttempts = new AttemptLimiter(10, attemptDuration);
  const config = { public: true };

  app.get('/api/session', { config }, async (request, reply): Promise<SessionState> => {
    const authentication = await authenticate(auth, request, reply);
    if (authentication) return { status: 'signed-in', account: toAccount(authentication.user) };
    // The browser asks again when someone comes back from their authenticator application.
    if (await twoFactor.isPending(request)) return { status: 'two-factor-required' };
    return { status: users.isEmpty() ? 'setup-required' : 'signed-out' };
  });

  /** Signs in to an account that was just created. */
  async function open(
    request: FastifyRequest,
    reply: FastifyReply,
    credentials: { email: string; password: string },
  ): Promise<SessionState> {
    const state = await signIn(auth, request, reply, credentials);
    if (state.status === 'signed-in') emails?.welcome(state.account);
    reply.code(201);
    return state;
  }

  app.post('/api/setup', { config }, async (request, reply): Promise<SessionState> => {
    const alreadyDone = () =>
      new HttpError(409, 'setup_already_done', 'The administrator already exists');
    if (!users.isEmpty()) throw alreadyDone();
    const { email, password } = parseBody(setupRequestSchema, request.body);
    if (!users.createFirst(email, await hashPassword(password))) throw alreadyDone();
    return open(request, reply, { email, password });
  });

  app.post('/api/invitations/check', { config }, (request): InvitationCheck => {
    const { token } = parseBody(invitationCheckRequestSchema, request.body);
    const invitation = invitations.find(token);
    if (!invitation) throw invalidInvitation();
    return { email: invitation.email, expiresAt: invitation.expiresAt.toISOString() };
  });

  const emailTaken = () =>
    new HttpError(409, 'email_taken', 'An account already uses this address');

  async function signUpWithInvitation(
    reply: FastifyReply,
    token: string,
    email: string,
    password: string,
  ): Promise<void> {
    // Checked first, so that strangers cannot make the server compute slow hashes.
    const invitation = invitations.find(token);
    if (!invitation) throw invalidInvitation();
    const wait = invitationAttempts.record(invitation.id);
    if (wait > 0) throw tooManyAttempts(reply, wait);

    const result = invitations.redeem(token, email, await hashPassword(password));
    if (result === 'invalid_invitation') throw invalidInvitation();
    if (result === 'email_taken') throw emailTaken();
  }

  async function signUpFreely(
    request: FastifyRequest,
    reply: FastifyReply,
    email: string,
    password: string,
  ): Promise<void> {
    const requireOpenRegistration = () => {
      if (settings.read().openRegistration) return;
      throw new HttpError(403, 'registration_closed', 'An invitation is required');
    };
    requireOpenRegistration();
    const wait = registrationAttempts.record(networkOf(request.ip));
    if (wait > 0) throw tooManyAttempts(reply, wait);

    const passwordHash = await hashPassword(password);
    // The administrator can close registration during the slow hash.
    requireOpenRegistration();
    if (!users.createMember(email, passwordHash)) throw emailTaken();
  }

  app.post('/api/accounts', { config }, async (request, reply): Promise<SessionState> => {
    const { token, email, password } = parseBody(signUpRequestSchema, request.body);
    await (token === undefined
      ? signUpFreely(request, reply, email, password)
      : signUpWithInvitation(reply, token, email, password));
    return open(request, reply, { email, password });
  });

  app.post('/api/session', { config }, async (request, reply): Promise<SessionState> => {
    const { email, password } = parseBody(signInRequestSchema, request.body);
    const network = networkOf(request.ip);
    const accountKey = `${network} ${email}`;

    // Counted before the check, so that simultaneous attempts are limited too.
    const wait = networkAttempts.record(network) || accountAttempts.record(accountKey);
    if (wait > 0) throw tooManyAttempts(reply, wait);

    const forgetAttempt = () => {
      networkAttempts.refund(network);
      accountAttempts.reset(accountKey);
    };
    try {
      const state = await signIn(auth, request, reply, { email, password });
      forgetAttempt();
      return state;
    } catch (error) {
      // Only said to someone who knows the password: it reveals that the account exists.
      if (error instanceof HttpError && error.code === 'account_disabled') forgetAttempt();
      throw error;
    }
  });

  // Public, so that signing out also works with an expired session.
  app.delete('/api/session', { config }, async (request, reply) => {
    await twoFactor.cancel(request);
    await callLibrary(request, reply, (options) => auth.api.signOut(options));
    return reply.code(204).send();
  });
}
