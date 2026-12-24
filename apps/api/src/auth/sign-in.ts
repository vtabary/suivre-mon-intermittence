import type { Account, SessionState } from '@smi/schemas';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Auth } from './auth.ts';
import { callLibrary } from './library.ts';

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

/**
 * Checks the password, then opens a session for this browser, unless the account also requires a
 * code.
 */
export async function signIn(
  auth: Auth,
  request: FastifyRequest,
  reply: FastifyReply,
  body: { email: string; password: string },
): Promise<Extract<SessionState, { status: 'signed-in' | 'two-factor-required' }>> {
  const result = await callLibrary(request, reply, (options) =>
    auth.api.signInEmail({ body, ...options }),
  );
  // Added by the module of the second factor, which the type of the function ignores.
  if ('twoFactorRedirect' in result) return { status: 'two-factor-required' };
  return { status: 'signed-in', account: toAccount(result.user) };
}
