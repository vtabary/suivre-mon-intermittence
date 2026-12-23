import { createHash, generateKeyPairSync, randomUUID, sign, type KeyObject } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { OidcConfig } from './auth/oidc-config.ts';

// Slow to generate, so shared by all the tests of a file.
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const forgedKey = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

function signToken(claims: object, key: KeyObject): string {
  const content = `${encode({ alg: 'RS256', kid: 'test' })}.${encode(claims)}`;
  return `${content}.${sign('sha256', Buffer.from(content), key).toString('base64url')}`;
}

async function readForm(request: IncomingMessage): Promise<URLSearchParams> {
  let body = '';
  for await (const chunk of request) body += String(chunk);
  return new URLSearchParams(body);
}

export interface Person {
  sub: string;
  email?: string;
  [claim: string]: unknown;
}

export interface TestProvider {
  config: OidcConfig;
  /** Signs the person in, and returns the address to which the browser is sent back. */
  authorize: (url: string, person: Person) => string;
  /** What the next answers get wrong. */
  faults: { claims?: object; omitIdToken?: boolean; forgeSignature?: boolean };
  close: () => Promise<void>;
}

/** Starts an OpenID Connect provider that checks what a real one does, and can misbehave. */
export async function startTestProvider(): Promise<TestProvider> {
  const codes = new Map<string, { person: Person; request: URLSearchParams }>();
  const people = new Map<string, Person>();
  const faults: TestProvider['faults'] = {};

  const server = createServer((request, response) => {
    const answer = (status: number, body: object) => {
      response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    };

    async function exchangeCode() {
      const form = await readForm(request);
      const grant = codes.get(form.get('code') ?? '');
      codes.delete(form.get('code') ?? '');
      const credentials = `${config.clientId}:${config.clientSecret}`;
      const verifier = form.get('code_verifier') ?? '';
      const isValid =
        request.headers.authorization === `Basic ${Buffer.from(credentials).toString('base64')}` &&
        form.get('redirect_uri') === config.redirectUri &&
        createHash('sha256').update(verifier).digest('base64url') ===
          grant?.request.get('code_challenge');
      if (!grant || !isValid) {
        answer(400, { error: 'invalid_grant' });
        return;
      }
      const accessToken = randomUUID();
      people.set(accessToken, grant.person);
      const now = Math.floor(Date.now() / 1000);
      const claims = {
        iss: config.issuer,
        aud: config.clientId,
        iat: now,
        exp: now + 60,
        nonce: grant.request.get('nonce'),
        ...grant.person,
        ...faults.claims,
      };
      answer(200, {
        access_token: accessToken,
        refresh_token: 'refresh-token-of-the-provider',
        token_type: 'Bearer',
        expires_in: 60,
        ...(!faults.omitIdToken && {
          id_token: signToken(claims, faults.forgeSignature ? forgedKey : privateKey),
        }),
      });
    }

    switch (request.url) {
      case '/.well-known/openid-configuration':
        answer(200, {
          issuer: config.issuer,
          authorization_endpoint: `${config.issuer}/authorize`,
          token_endpoint: `${config.issuer}/token`,
          userinfo_endpoint: `${config.issuer}/userinfo`,
          jwks_uri: `${config.issuer}/keys`,
          id_token_signing_alg_values_supported: ['RS256'],
        });
        break;
      case '/keys':
        answer(200, {
          keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'test', alg: 'RS256', use: 'sig' }],
        });
        break;
      case '/userinfo':
        answer(200, people.get(request.headers.authorization?.slice('Bearer '.length) ?? '') ?? {});
        break;
      case '/token':
        void exchangeCode();
        break;
      default:
        answer(404, {});
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const config: OidcConfig = {
    issuer: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`,
    clientId: 'smi',
    clientSecret: 'secret-of-the-client',
    label: 'Test',
    redirectUri: 'https://smi.example.org/api/oidc/callback',
  };

  return {
    config,
    faults,
    authorize: (url, person) => {
      const { searchParams: request } = new URL(url);
      const code = randomUUID();
      codes.set(code, { person, request });
      const back = new URL(request.get('redirect_uri') ?? '');
      back.searchParams.set('code', code);
      back.searchParams.set('state', request.get('state') ?? '');
      return back.pathname + back.search;
    },
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          resolve();
        });
        server.closeAllConnections();
      }),
  };
}
