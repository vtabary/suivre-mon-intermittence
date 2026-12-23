import type { Account, SessionState } from '@smi/schemas';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { SessionRepository } from '../repositories/sessions.ts';
import type { User } from '../repositories/users.ts';
import { readSessionToken, sendSessionCookie } from './guard.ts';

export const toAccount = ({ id, email, role }: User): Account => ({ id, email, role });

/** Signs the browser in, once it has proved that it can use the account. */
export function openSession(
  request: FastifyRequest,
  reply: FastifyReply,
  sessions: SessionRepository,
  user: User,
): SessionState {
  // Replaces the previous session of this browser, if any.
  const previous = readSessionToken(request);
  if (previous) sessions.deleteByToken(previous);
  sendSessionCookie(reply, sessions.create(user.id, request.headers['user-agent']));
  return { status: 'signed-in', account: toAccount(user) };
}
