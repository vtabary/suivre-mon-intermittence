import type { SessionState, TwoFactorCode, TwoFactorSetup } from '@smi/schemas';
import { parseCookies } from 'better-auth/cookies';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { HttpError } from '../http.ts';
import { AttemptLimiter } from './attempt-limiter.ts';
import type { Auth } from './auth.ts';
import { callLibrary } from './library.ts';
import { toAccount } from './sign-in.ts';

// Longer than the 90 seconds during which the library accepts a code.
const codeLifetime = 2 * 60 * 1000;

/** Second step of a sign-in with a password, for the accounts that ask for it. */
export class TwoFactor {
  readonly #auth: Auth;
  // The library would accept the same code again, for example from someone who saw it typed.
  readonly #usedCodes = new AttemptLimiter(1, codeLifetime);

  constructor(auth: Auth) {
    this.#auth = auth;
  }

  /**
   * Finds the sign-in that this browser has started. The signature of the cookie is not checked
   * here: the library does it before opening a session.
   */
  async #findPending(request: FastifyRequest) {
    const { createAuthCookie, internalAdapter } = await this.#auth.$context;
    const { name } = createAuthCookie('two_factor');
    const cookie = parseCookies(request.headers.cookie ?? '').get(name);
    const identifier = decode(cookie ?? '').split('.')[0] ?? '';
    // The same table holds the links that reset a password.
    if (!identifier.startsWith('2fa-')) return undefined;
    const found = await internalAdapter.findVerificationValue(identifier);
    if (!found || found.expiresAt <= new Date()) return undefined;
    return { identifier, userId: found.value };
  }

  async isPending(request: FastifyRequest): Promise<boolean> {
    return (await this.#findPending(request)) !== undefined;
  }

  /** Gives up the sign-in that this browser has started, if any. */
  async cancel(request: FastifyRequest): Promise<void> {
    const pending = await this.#findPending(request);
    if (!pending) return;
    const { internalAdapter } = await this.#auth.$context;
    await internalAdapter.deleteVerificationByIdentifier(pending.identifier);
  }

  /** Runs a call that checks a code of the application, and refuses a code already used. */
  async #useCode<Result>(
    userId: string,
    code: string,
    call: () => Promise<Result>,
  ): Promise<Result> {
    const key = `${userId} ${code}`;
    // Recorded before the check, so that simultaneous requests cannot share a code.
    if (this.#usedCodes.record(key) > 0) {
      throw new HttpError(401, 'invalid_code', 'The code was already used');
    }
    try {
      return await call();
    } catch (error) {
      this.#usedCodes.reset(key);
      throw error;
    }
  }

  /** Ends a sign-in. The library limits the attempts, per sign-in and per account. */
  async signIn(
    request: FastifyRequest,
    reply: FastifyReply,
    { kind, code }: TwoFactorCode,
  ): Promise<SessionState> {
    const pending = await this.#findPending(request);
    if (!pending) {
      throw new HttpError(401, 'two_factor_expired', 'The password must be typed again');
    }
    const body = { code };
    const { user } =
      kind === 'app'
        ? await this.#useCode(pending.userId, code, () =>
            callLibrary(request, reply, (options) =>
              this.#auth.api.verifyTOTP({ body, ...options }),
            ),
          )
        : await callLibrary(request, reply, (options) =>
            this.#auth.api.verifyBackupCode({ body, ...options }),
          );
    return { status: 'signed-in', account: toAccount(user) };
  }

  /** Prepares an authenticator application. Nothing is required until its first code. */
  async prepare(
    request: FastifyRequest,
    reply: FastifyReply,
    password: string,
  ): Promise<TwoFactorSetup> {
    const setup = await callLibrary(request, reply, (options) =>
      this.#auth.api.enableTwoFactor({ body: { password, method: 'totp' }, ...options }),
    );
    if (setup.method !== 'totp') throw new Error('The library did not prepare an application');
    const key = new URL(setup.totpURI).searchParams.get('secret') ?? '';
    return { uri: setup.totpURI, key, backupCodes: setup.backupCodes };
  }

  async activate(
    request: FastifyRequest,
    reply: FastifyReply,
    userId: string,
    code: string,
  ): Promise<void> {
    await this.#useCode(userId, code, () =>
      callLibrary(request, reply, (options) =>
        this.#auth.api.verifyTOTP({ body: { code }, ...options }),
      ),
    );
  }

  async disable(request: FastifyRequest, reply: FastifyReply, password: string): Promise<void> {
    await callLibrary(request, reply, (options) =>
      this.#auth.api.disableTwoFactor({ body: { password }, ...options }),
    );
  }

  /** Replaces the backup codes: the previous ones no longer work. */
  async renewBackupCodes(
    request: FastifyRequest,
    reply: FastifyReply,
    password: string,
  ): Promise<string[]> {
    const { backupCodes } = await callLibrary(request, reply, (options) =>
      this.#auth.api.generateBackupCodes({ body: { password }, ...options }),
    );
    return backupCodes;
  }

  async countBackupCodes(userId: string): Promise<number> {
    const { backupCodes } = await this.#auth.api.viewBackupCodes({ body: { userId } });
    return backupCodes.length;
  }
}

function decode(cookie: string): string {
  try {
    return decodeURIComponent(cookie);
  } catch {
    return '';
  }
}
