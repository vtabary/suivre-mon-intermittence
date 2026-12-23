import { emailSchema, type ErrorCode, type OidcStatus } from '@smi/schemas';
import { APIError, getOAuthState } from 'better-auth/api';
import type { GenericOAuthConfig } from 'better-auth/plugins/generic-oauth';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { InvitationRepository } from '../repositories/invitations.ts';
import type { SettingsRepository } from '../repositories/settings.ts';
import { createAuth, type Auth, type AuthOptions } from './auth.ts';
import { callLibrary, selectHeaders, sendCookies } from './library.ts';
import type { OidcConfig } from './oidc-config.ts';
import { hashToken } from './token.ts';

/** Page of the interface that explains a failure, given after the `#`. */
const failurePath = '/connexion-externe';
/** Page that offers to link the account. */
const settingsPath = '/reglages';

const statusTimeout = 5000;

/** Failures reported by the library, or by the provider for the first one. */
const failures: Partial<Record<string, ErrorCode>> = {
  access_denied: 'oidc_cancelled',
  account_not_linked: 'oidc_account_not_linked',
  account_already_linked_to_different_user: 'oidc_already_linked',
  email_not_found: 'oidc_email_missing',
  state_mismatch: 'oidc_expired',
  BANNED_USER: 'account_disabled',
  // Thrown by `admitUser`.
  registration_closed: 'registration_closed',
  invalid_invitation: 'invalid_invitation',
  oidc_email_missing: 'oidc_email_missing',
};

const refuse = (code: ErrorCode, message: string) => new APIError('FORBIDDEN', { code, message });

function describeProvider(config: OidcConfig, providerId: string): GenericOAuthConfig {
  return {
    providerId,
    discoveryUrl: discoveryUrl(config),
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    // Method that providers expect by default, and the only one that some of them accept.
    authentication: 'basic',
    redirectURI: config.redirectUri,
    scopes: ['openid', 'email'],
    pkce: true,
    requireIdTokenVerification: true,
    // The library would otherwise be satisfied with an answer that has no signed token.
    accountSubject: ({ tokens, profile }) => (tokens.idToken ? (profile.sub ?? '') : ''),
    // The application does not ask for a name nor a picture.
    mapProfileToUser: () => ({ name: '', image: undefined }),
  };
}

const discoveryUrl = ({ issuer }: OidcConfig) => `${issuer}/.well-known/openid-configuration`;

/** Signs people in with the OpenID Connect provider of the instance. */
export class Oidc {
  readonly config: OidcConfig;
  /**
   * Identifies an account together with the subject given by the provider. It depends on the
   * issuer: another provider can give the same subject to someone else.
   */
  readonly providerId: string;
  readonly #createAuth: () => Auth;
  #auth: Auth | undefined;

  constructor(
    config: OidcConfig,
    options: Omit<AuthOptions, 'oidc'>,
    invitations: InvitationRepository,
    settings: SettingsRepository,
  ) {
    this.config = config;
    this.providerId = `oidc-${hashToken(config.issuer).slice(0, 32)}`;
    const provider = describeProvider(config, this.providerId);

    async function admitUser({ email }: { email: string }): Promise<void> {
      if (!emailSchema.safeParse(email).success) {
        throw refuse('oidc_email_missing', 'The provider does not give a valid address');
      }
      // Set by `startSignIn`, and encrypted while the browser is at the provider.
      const state: Record<string, unknown> | null = await getOAuthState();
      const invitationId = state?.['invitationId'];
      if (typeof invitationId === 'string') {
        if (invitations.consume(invitationId)) return;
        throw refuse('invalid_invitation', 'The invitation was used, revoked or has expired');
      }
      if (settings.read().openOidcRegistration) return;
      throw refuse('registration_closed', 'An invitation is required');
    }
    this.#createAuth = () => createAuth({ ...options, oidc: { provider, admitUser } });
  }

  /**
   * Separate from the instance that handles passwords and sessions, and created on first use: it
   * waits for the provider, whose failure must not prevent signing in with a password.
   */
  get #library(): Auth {
    return (this.#auth ??= this.#createAuth());
  }

  /** Returns the address of the provider to which the browser must go. */
  async startSignIn(
    request: FastifyRequest,
    reply: FastifyReply,
    invitationId: string | undefined,
  ): Promise<string> {
    const { url } = await callLibrary(request, reply, (options) =>
      this.#library.api.signInSocial({
        body: {
          provider: this.providerId,
          callbackURL: '/',
          errorCallbackURL: failurePath,
          disableRedirect: true,
          ...(invitationId !== undefined && { additionalData: { invitationId } }),
        },
        ...options,
      }),
    );
    if (!url) throw new Error('The library did not return the address of the provider');
    return url;
  }

  /** Same as `startSignIn`, to link the provider to the account that is signed in. */
  async startLink(request: FastifyRequest, reply: FastifyReply): Promise<string> {
    const { url } = await callLibrary(request, reply, (options) =>
      this.#library.api.linkSocialAccount({
        body: {
          provider: this.providerId,
          callbackURL: settingsPath,
          errorCallbackURL: failurePath,
          disableRedirect: true,
        },
        ...options,
      }),
    );
    return url;
  }

  /** Handles the return of the browser, and returns the page to open. */
  async finish(request: FastifyRequest, reply: FastifyReply): Promise<string> {
    const { baseURL } = await this.#library.$context;
    const url = new URL(`${baseURL}/callback/${this.providerId}`);
    url.search = new URL(request.url, baseURL).search;
    const response = await this.#library.handler(
      new Request(url, { headers: selectHeaders(request) }),
    );
    sendCookies(request, reply, response.headers);

    const location = response.headers.get('location');
    const target = location === null ? null : URL.parse(location, baseURL);
    const error = target ? target.searchParams.get('error') : 'no_redirection';
    if (target && error === null) return target.pathname;
    const code = failures[error ?? ''] ?? 'oidc_failed';
    request.log.warn({ code, error }, 'Sign-in with OpenID Connect failed');
    return `${failurePath}#${code}`;
  }

  /** Describes the provider to the administrator, without the secret. */
  async readStatus(): Promise<NonNullable<OidcStatus>> {
    const { label, issuer, clientId, redirectUri } = this.config;
    let reachable = false;
    try {
      const signal = AbortSignal.timeout(statusTimeout);
      const response = await fetch(discoveryUrl(this.config), { signal });
      const document: unknown = await response.json();
      reachable =
        response.ok &&
        typeof document === 'object' &&
        document !== null &&
        'authorization_endpoint' in document;
    } catch {
      // Down, unknown address, or not an OpenID Connect provider.
    }
    return { label, issuer, clientId, redirectUri, reachable };
  }
}
