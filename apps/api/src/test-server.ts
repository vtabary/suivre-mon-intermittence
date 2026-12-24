import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, type DatabaseConnection } from '@smi/db';
import { sessionStateSchema, type SessionState } from '@smi/schemas';
import type { FastifyInstance, InjectOptions, LightMyRequestResponse } from 'fastify';
import { buildApp, type AppOptions } from './app.ts';
import { InvitationRepository } from './repositories/invitations.ts';

/** Key of the cookies in the tests. */
export const secret = 'secret of the tests, long enough';

export const admin = { email: 'admin@example.org', password: 'a long password' };
export type Credentials = typeof admin;

/** Browser of a test: it keeps its cookies from one request to the next. */
export class TestBrowser {
  /** Cookie of the session. */
  cookie: string | undefined;
  /** Cookies of the sign-ins and passkeys in progress. */
  readonly #others = new Map<string, string>();
  readonly #app: FastifyInstance;

  constructor(app: FastifyInstance) {
    this.#app = app;
  }

  async send(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    body?: object,
    options: InjectOptions = {},
  ): Promise<LightMyRequestResponse> {
    const response = await this.#app.inject({
      method,
      url,
      ...(body && { payload: body }),
      ...((this.cookie !== undefined || this.#others.size > 0) && {
        cookies: {
          ...Object.fromEntries(this.#others),
          ...(this.cookie !== undefined && { 'smi.session_token': this.cookie }),
        },
      }),
      ...options,
    });
    for (const { name, value } of response.cookies) {
      if (name === 'smi.session_token') this.cookie = value === '' ? undefined : value;
      else if (['smi.two_factor', 'smi.passkey'].includes(name)) this.#others.set(name, value);
    }
    return response;
  }

  /** Calls a route of the library. */
  auth(path: string, body?: object, options?: InjectOptions): Promise<LightMyRequestResponse> {
    return this.send(body ? 'POST' : 'GET', `/api/auth${path}`, body, options);
  }

  signUp(account: Credentials, invitationToken?: string): Promise<LightMyRequestResponse> {
    return this.auth('/sign-up/email', { name: '', ...account, invitationToken });
  }

  async state(): Promise<SessionState> {
    return sessionStateSchema.parse((await this.auth('/session-state')).json());
  }

  async isSignedIn(): Promise<boolean> {
    return (await this.auth('/list-sessions')).statusCode === 200;
  }
}

export interface TestServer {
  app: FastifyInstance;
  database: DatabaseConnection;
  browser: () => TestBrowser;
  /** Creates the administrator and returns their browser. */
  setup: () => Promise<TestBrowser>;
  /** Creates an ordinary account and returns its browser. */
  addMember: (account: Credentials) => Promise<TestBrowser>;
  close: () => Promise<void>;
}

/** Builds a server on an empty database of its own. */
export function createTestServer(
  options: Omit<AppOptions, 'database' | 'secret'> = {},
): TestServer {
  const folder = mkdtempSync(join(tmpdir(), 'smi-api-'));
  const database = openDatabase(join(folder, 'smi.sqlite'));
  const app = buildApp({ database, secret, ...options });
  const browser = () => new TestBrowser(app);
  return {
    app,
    database,
    browser,
    setup: async () => {
      const created = browser();
      await created.signUp(admin);
      return created;
    },
    addMember: async (account) => {
      const { token } = new InvitationRepository(database.db).create('');
      const created = browser();
      const response = await created.signUp(account, token);
      if (response.statusCode !== 200) throw new Error(response.body);
      return created;
    },
    close: async () => {
      await app.close();
      database.close();
      rmSync(folder, { recursive: true, force: true });
    },
  };
}
