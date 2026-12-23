import type { ErrorCode } from '@smi/schemas';
import { isAPIError } from 'better-auth/api';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { HttpError } from '../http.ts';

/** Refusals of the library that the interface can explain. */
const errorCodes: Partial<Record<string, ErrorCode>> = {
  INVALID_EMAIL_OR_PASSWORD: 'invalid_credentials',
  INVALID_PASSWORD: 'wrong_password',
  INVALID_TOKEN: 'invalid_password_reset',
  BANNED_USER: 'account_disabled',
  UNAUTHORIZED: 'unauthenticated',
  CREDENTIAL_ACCOUNT_NOT_FOUND: 'password_required',
  PROVIDER_NOT_FOUND: 'oidc_unavailable',
};

const statuses: Partial<Record<ErrorCode, number>> = {
  invalid_credentials: 401,
  wrong_password: 403,
  invalid_password_reset: 404,
  account_disabled: 403,
  unauthenticated: 401,
  password_required: 409,
  oidc_unavailable: 502,
};

function translate(error: unknown): unknown {
  if (!isAPIError(error)) return error;
  const code = errorCodes[error.body?.code ?? ''];
  if (!code) return error;
  return new HttpError(statuses[code] ?? 400, code, error.message);
}

/** Headers that the library needs, and nothing else. */
export function selectHeaders({ headers }: FastifyRequest): Headers {
  const selected = new Headers();
  if (headers.cookie !== undefined) selected.set('cookie', headers.cookie);
  const userAgent = headers['user-agent'];
  if (userAgent !== undefined) selected.set('user-agent', userAgent.slice(0, 300));
  return selected;
}

/** Gives the cookies of the library to the browser. */
export function sendCookies(request: FastifyRequest, reply: FastifyReply, headers: Headers): void {
  for (const cookie of headers.getSetCookie()) {
    reply.header('set-cookie', request.protocol === 'https' ? `${cookie}; Secure` : cookie);
  }
}

interface LibraryOptions {
  headers: Headers;
  returnHeaders: true;
}

/** Calls the library on behalf of a request: sends its cookies back and translates its errors. */
export async function callLibrary<Result>(
  request: FastifyRequest,
  reply: FastifyReply,
  call: (options: LibraryOptions) => Promise<{ headers: Headers; response: Result }>,
): Promise<Result> {
  try {
    const { headers, response } = await call({
      headers: selectHeaders(request),
      returnHeaders: true,
    });
    sendCookies(request, reply, headers);
    return response;
  } catch (error) {
    throw translate(error);
  }
}
