import { z } from 'zod';
import { tokenSchema } from './auth.ts';

/** Body of `POST /api/oidc/sign-in`. */
export const oidcSignInRequestSchema = z.object({
  /** Token of an invitation, which allows creating an account when registration is closed. */
  invitationToken: tokenSchema.optional(),
});
export type OidcSignInRequest = z.infer<typeof oidcSignInRequestSchema>;

/** Response of the routes that send the browser to the provider. */
export const oidcRedirectSchema = z.object({ url: z.url({ protocol: /^https?$/ }) });
export type OidcRedirect = z.infer<typeof oidcRedirectSchema>;

/** Response of `GET /api/account/sign-in-methods`. */
export const signInMethodsSchema = z.object({
  password: z.boolean(),
  /** Null when no provider is configured. */
  oidc: z.object({ label: z.string(), linked: z.boolean() }).nullable(),
  /** Null when no authenticator application protects the account. */
  twoFactor: z.object({ backupCodesLeft: z.number() }).nullable(),
});
export type SignInMethods = z.infer<typeof signInMethodsSchema>;
