import type { Account, SessionState } from '@smi/schemas';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Auth } from './auth.ts';
import { callLibrary } from './library.ts';

export const toAccount = (user: {
  id: string;
  email: string;
  role?: string | null | undefined;
}): Account => ({
  id: user.id,
  email: user.email,
  // The least powerful one, should the role ever be missing.
  role: user.role === 'admin' ? 'admin' : 'member',
});

/** Checks the password, then opens a session for this browser. */
export async function signIn(
  auth: Auth,
  request: FastifyRequest,
  reply: FastifyReply,
  body: { email: string; password: string },
): Promise<SessionState> {
  const { user } = await callLibrary(request, reply, (options) =>
    auth.api.signInEmail({ body, ...options }),
  );
  return { status: 'signed-in', account: toAccount(user) };
}
