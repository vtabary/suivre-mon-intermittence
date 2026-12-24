import type { OidcStatus } from '@smi/schemas';
import type { BetterAuthPlugin } from 'better-auth';
import { genericOAuth, type GenericOAuthConfig } from 'better-auth/plugins/generic-oauth';
import type { OidcConfig } from './oidc-config.ts';
import { hashToken } from './token.ts';

const statusTimeout = 5000;

const discoveryUrl = ({ issuer }: OidcConfig) => `${issuer}/.well-known/openid-configuration`;

/**
 * Identifies an account together with the subject given by the provider. It depends on the issuer:
 * another provider can give the same subject to someone else.
 */
export const oidcProviderId = ({ issuer }: OidcConfig) => `oidc-${hashToken(issuer).slice(0, 32)}`;

function describeProvider(config: OidcConfig): GenericOAuthConfig {
  return {
    providerId: oidcProviderId(config),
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
  };
}

/**
 * Signs in with the provider. The module of the library questions it before answering any request,
 * even those that only need a password. It starts here as if this had failed: it then tries again
 * when someone signs in with the provider, and gives up after 10 seconds.
 */
export function oidcSignIn(config: OidcConfig | undefined) {
  const providers = config ? [describeProvider(config)] : [];
  const genericOAuthPendingDiscovery = new Map(
    providers.map((provider) => [provider.providerId, provider]),
  );
  return {
    ...genericOAuth({ config: providers }),
    init: () => ({ context: { genericOAuthPendingDiscovery } }),
  } satisfies BetterAuthPlugin;
}

/** Describes the provider to the administrator, without the secret. */
export async function readOidcStatus(config: OidcConfig): Promise<NonNullable<OidcStatus>> {
  const { label, issuer, clientId, redirectUri } = config;
  let reachable = false;
  try {
    const signal = AbortSignal.timeout(statusTimeout);
    const response = await fetch(discoveryUrl(config), { signal });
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
