import {
  setupRequestSchema,
  signInRequestSchema,
  type Account,
  type SessionState,
} from '@smi/schemas';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AttemptLimiter, networkOf } from '../auth/attempt-limiter.ts';
import {
  authenticate,
  clearSessionCookie,
  readSessionToken,
  sendSessionCookie,
} from '../auth/guard.ts';
import { hashPassword, verifyPassword } from '../auth/password.ts';
import { tooManyAttempts } from '../auth/too-many-attempts.ts';
import { HttpError, parseBody } from '../http.ts';
import type { SessionRepository } from '../repositories/sessions.ts';
import type { User, UserRepository } from '../repositories/users.ts';

const attemptDuration = 15 * 60 * 1000;

const toAccount = ({ id, email, role }: User): Account => ({ id, email, role });

/** Registers the routes that work without a session: first launch, sign-in and sign-out. */
export function registerSessionRoutes(
  app: FastifyInstance,
  users: UserRepository,
  sessions: SessionRepository,
): void {
  // The account is counted per network: a stranger cannot lock its owner out.
  const accountAttempts = new AttemptLimiter(5, attemptDuration);
  const networkAttempts = new AttemptLimiter(30, attemptDuration);
  const config = { public: true };

  function openSession(request: FastifyRequest, reply: FastifyReply, user: User): SessionState {
    // Replaces the previous session of this browser, if any.
    const previous = readSessionToken(request);
    if (previous) sessions.deleteByToken(previous);
    sendSessionCookie(reply, sessions.create(user.id, request.headers['user-agent']));
    return { status: 'signed-in', account: toAccount(user) };
  }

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
    return openSession(request, reply, user);
  });

  app.post('/api/session', { config }, async (request, reply): Promise<SessionState> => {
    const { email, password } = parseBody(signInRequestSchema, request.body);
    const network = networkOf(request.ip);
    const accountKey = `${network} ${email}`;

    // Counted before the check, so that simultaneous attempts are limited too.
    const wait = networkAttempts.record(network) || accountAttempts.record(accountKey);
    if (wait > 0) throw tooManyAttempts(reply, wait);

    const user = users.findByEmail(email);
    const valid = await verifyPassword(password, user?.passwordHash);
    if (!user || !valid) {
      throw new HttpError(401, 'invalid_credentials', 'Unknown account or wrong password');
    }
    networkAttempts.refund(network);
    accountAttempts.reset(accountKey);
    return openSession(request, reply, user);
  });

  // Public, so that signing out also works with an expired session.
  app.delete('/api/session', { config }, (request, reply) => {
    const token = readSessionToken(request);
    if (token) sessions.deleteByToken(token);
    clearSessionCookie(reply);
    return reply.code(204).send();
  });
}
