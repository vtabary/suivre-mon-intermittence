/** Provider of OpenID Connect, shared by the whole instance. */
export interface OidcConfig {
  /** Address of the provider, without a slash at the end. */
  issuer: string;
  clientId: string;
  clientSecret: string;
  /** Name of the provider on the buttons. */
  label: string;
  /** Address of this application to which the provider sends the browser back. */
  redirectUri: string;
}

export const oidcCallbackPath = '/api/oidc/callback';
