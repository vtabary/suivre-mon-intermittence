import { captchaHeader } from '@smi/schemas';
import type { FastifyReply, FastifyRequest } from 'fastify';

/** Better Auth only sees this address: the links are built from the public one. */
export const libraryUrl = 'http://localhost/api/auth';

/** Headers that the library needs, and nothing else. */
function selectHeaders({ headers, ip }: FastifyRequest): Headers {
  // Used to limit the attempts. Fastify only believes the header of the proxies that are trusted.
  const selected = new Headers({ 'x-forwarded-for': ip });
  if (headers.cookie !== undefined) selected.set('cookie', headers.cookie);
  const userAgent = headers['user-agent'];
  if (userAgent !== undefined) selected.set('user-agent', userAgent.slice(0, 300));
  const proof = headers[captchaHeader];
  if (typeof proof === 'string') selected.set(captchaHeader, proof);
  return selected;
}

/** Gives the cookies of the library to the browser. */
function sendCookies(request: FastifyRequest, reply: FastifyReply, headers: Headers): void {
  for (const cookie of headers.getSetCookie()) {
    // Decided for each request: a local network has no HTTPS.
    reply.header('set-cookie', request.protocol === 'https' ? `${cookie}; Secure` : cookie);
  }
}

interface LibraryOptions {
  headers: Headers;
  returnHeaders: true;
}

/** Calls a function of the library on behalf of a request, and sends its cookies back. */
export async function callLibrary<Result>(
  request: FastifyRequest,
  reply: FastifyReply,
  call: (options: LibraryOptions) => Promise<{ headers: Headers; response: Result }>,
): Promise<Result> {
  const { headers, response } = await call({
    headers: selectHeaders(request),
    returnHeaders: true,
  });
  sendCookies(request, reply, headers);
  return response;
}

/** Hands a request over to a route of the library. */
export async function forward(
  { handler }: { handler: (request: Request) => Promise<Response> },
  path: string,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<FastifyReply> {
  const url = new URL(libraryUrl + path);
  url.search = new URL(request.url, libraryUrl).search;
  const headers = selectHeaders(request);
  const { method, body } = request;
  if (method === 'POST') headers.set('content-type', 'application/json');
  const response = await handler(
    new Request(url, {
      method,
      headers,
      ...(method === 'POST' && { body: JSON.stringify(body ?? {}) }),
    }),
  );

  sendCookies(request, reply, response.headers);
  for (const name of ['content-type', 'location']) {
    const value = response.headers.get(name);
    if (value !== null) reply.header(name, value);
  }
  return reply.code(response.status).send(await response.text());
}
