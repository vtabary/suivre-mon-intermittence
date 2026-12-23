import {
  invitationCheckRequestSchema,
  setupRequestSchema,
  signInRequestSchema,
  signUpRequestSchema,
  type InvitationCheck,
  type SessionState,
} from '@smi/schemas';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AttemptLimiter, networkOf } from '../auth/attempt-limiter.ts';
import { authenticate, clearSessionCookie, readSessionToken } from '../auth/guard.ts';
import { openSession, toAccount } from '../auth/open-session.ts';
import { hashPassword, verifyPassword } from '../auth/password.ts';
import { tooManyAttempts } from '../auth/too-many-attempts.ts';
import { HttpError, parseBody } from '../http.ts';
import type { InvitationRepository } from '../repositories/invitations.ts';
import type { SessionRepository } from '../repositories/sessions.ts';
import type { SettingsRepository } from '../repositories/settings.ts';
import type { User, UserRepository } from '../repositories/users.ts';

const attemptDuration = 15 * 60 * 1000;

/** Registers the routes that work without a session: first launch, sign-up, sign-in and sign-out. */
export function registerSessionRoutes(
  app: FastifyInstance,
  users: UserRepository,
  sessions: SessionRepository,
  invitations: InvitationRepository,
  settings: SettingsRepository,
): void {
  // The account is counted per network: a stranger cannot lock its owner out.
  const accountAttempts = new AttemptLimiter(5, attemptDuration);
  const networkAttempts = new AttemptLimiter(30, attemptDuration);
  // Holding a link must not allow finding out which addresses have an account.
  const invitationAttempts = new AttemptLimiter(10, attemptDuration);
  // Same reason, and strangers must not fill the database either.
  const registrationAttempts = new AttemptLimiter(10, attemptDuration);
  const config = { public: true };

  app.get('/api/session', { config }, (request, reply): SessionState => {
    const authentication = authenticate(request, reply, sessions);
    if (authentication) return { status: 'signed-in', account: toAccount(authentication.user) };
    return { status: users.isEmpty() ? 'setup-required' : 'signed-out' };
  });

  app.post('/api/setup', { config }, async (request, reply): Promise<SessionState> => {
    const alreadyDone = () =>
      new HttpError(409, 'setup_already_done', 'The administrator already exists');
    if (!users.isEmpty()) throw alreadyDone();
    const { email, password } = parseBody(setupRequestSchema, request.body);
    const user = users.createFirst(email, await hashPassword(password));
    if (!user) throw alreadyDone();
    reply.code(201);
    return openSession(request, reply, sessions, user);
  });

  const invalidInvitation = () =>
    new HttpError(404, 'invalid_invitation', 'The invitation is unknown, used, revoked or expired');

  app.post('/api/invitations/check', { config }, (request): InvitationCheck => {
    const { token } = parseBody(invitationCheckRequestSchema, request.body);
    const invitation = invitations.find(token);
    if (!invitation) throw invalidInvitation();
    return { expiresAt: invitation.expiresAt.toISOString() };
  });

  const emailTaken = () =>
    new HttpError(409, 'email_taken', 'An account already uses this address');

  async function signUpWithInvitation(
    reply: FastifyReply,
    token: string,
    email: string,
    password: string,
  ): Promise<User> {
    // Checked first, so that strangers cannot make the server compute slow hashes.
    const invitation = invitations.find(token);
    if (!invitation) throw invalidInvitation();
    const wait = invitationAttempts.record(invitation.id);
    if (wait > 0) throw tooManyAttempts(reply, wait);

    const result = invitations.redeem(token, email, await hashPassword(password));
    if (result === 'invalid_invitation') throw invalidInvitation();
    if (result === 'email_taken') throw emailTaken();
    return result;
  }

  async function signUpFreely(
    request: FastifyRequest,
    reply: FastifyReply,
    email: string,
    password: string,
  ): Promise<User> {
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
    const user = users.createMember(email, passwordHash);
    if (!user) throw emailTaken();
    return user;
  }

  app.post('/api/accounts', { config }, async (request, reply): Promise<SessionState> => {
    const { token, email, password } = parseBody(signUpRequestSchema, request.body);
    const user = await (token === undefined
      ? signUpFreely(request, reply, email, password)
      : signUpWithInvitation(reply, token, email, password));
    reply.code(201);
    return openSession(request, reply, sessions, user);
  });

  app.post('/api/session', { config }, async (request, reply): Promise<SessionState> => {
    const { email, password } = parseBody(signInRequestSchema, request.body);
    const network = networkOf(request.ip);
    const accountKey = `${network} ${email}`;

    // Counted before the check, so that simultaneous attempts are limited too.
    const wait = networkAttempts.record(network) || accountAttempts.record(accountKey);
    if (wait > 0) throw tooManyAttempts(reply, wait);

    const checkedHash = users.findByEmail(email)?.passwordHash;
    const valid = await verifyPassword(password, checkedHash);
    // Read again: the account can be disabled or its password reset during the slow check.
    const user = users.findByEmail(email);
    if (!user || !valid || user.passwordHash !== checkedHash) {
      throw new HttpError(401, 'invalid_credentials', 'Unknown account or wrong password');
    }
    networkAttempts.refund(network);
    accountAttempts.reset(accountKey);
    // Only said to someone who knows the password: it reveals that the account exists.
    if (user.disabled) throw new HttpError(403, 'account_disabled', 'The account is disabled');
    return openSession(request, reply, sessions, user);
  });

  // Public, so that signing out also works with an expired session.
  app.delete('/api/session', { config }, (request, reply) => {
    const token = readSessionToken(request);
    if (token) sessions.deleteByToken(token);
    clearSessionCookie(reply);
    return reply.code(204).send();
  });
}
