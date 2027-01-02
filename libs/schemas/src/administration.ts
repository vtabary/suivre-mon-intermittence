import { z } from 'zod';
import { accountSchema } from './auth.ts';

/** Body of `PUT /api/admin/settings`, and response of `GET /api/admin/settings`. */
export const instanceSettingsSchema = z.object({
  /** Anyone can create a local account. */
  openRegistration: z.boolean(),
  /** The first sign-in with OpenID Connect creates an account. */
  openOidcRegistration: z.boolean(),
  /** The public forms are protected from robots. */
  captcha: z.boolean(),
});
export type InstanceSettings = z.infer<typeof instanceSettingsSchema>;

/** Response of `GET /api/sign-in-options`: what a visitor can do without a session. */
export const signInOptionsSchema = z.object({
  /** No account exists yet: the first one becomes the administrator. */
  setupRequired: z.boolean(),
  openRegistration: z.boolean(),
  /** The public forms are protected from robots. */
  captcha: z.boolean(),
  /** Cloudflare Turnstile does it when the captcha is on, instead of a computation. */
  turnstile: z.boolean(),
  /** Provider with which people can sign in, as Better Auth names it. */
  oidc: z.object({ label: z.string(), providerId: z.string() }).nullable(),
  /** The instance can send e-mails. */
  emailEnabled: z.boolean(),
  /** Only address at which passkeys work. Null when the instance does not offer them. */
  passkeyOrigin: z.string().nullable(),
  /** Where to send the pages opened. Null when the instance does not count them. */
  matomo: z.object({ endpoint: z.url(), siteId: z.number() }).nullable(),
});
export type SignInOptions = z.infer<typeof signInOptionsSchema>;

/** Response of `GET /api/admin/oidc`: null when no provider is configured. Never has the secret. */
export const oidcStatusSchema = z
  .object({
    label: z.string(),
    issuer: z.string(),
    clientId: z.string(),
    /** Address to declare to the provider. */
    redirectUri: z.string(),
    reachable: z.boolean(),
  })
  .nullable();
export type OidcStatus = z.infer<typeof oidcStatusSchema>;

/** Response of `GET /api/admin/accounts`, oldest first. */
export const managedAccountsSchema = z.array(
  accountSchema.extend({
    disabled: z.boolean(),
    /** Has an authenticator application or passkeys, which the administrator can remove. */
    hasSecondFactor: z.boolean(),
    createdAt: z.iso.datetime(),
  }),
);
export type ManagedAccounts = z.infer<typeof managedAccountsSchema>;
