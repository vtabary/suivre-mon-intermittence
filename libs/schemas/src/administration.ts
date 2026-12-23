import { z } from 'zod';
import { accountSchema } from './auth.ts';

/** Body of `PUT /api/admin/settings`, and response of `GET /api/admin/settings`. */
export const instanceSettingsSchema = z.object({
  /** Anyone can create a local account. */
  openRegistration: z.boolean(),
  /** The first sign-in with OpenID Connect creates an account. */
  openOidcRegistration: z.boolean(),
  hidePasswordSignIn: z.boolean(),
});
export type InstanceSettings = z.infer<typeof instanceSettingsSchema>;

/** Response of `GET /api/sign-in-options`: what a visitor can do without a session. */
export const signInOptionsSchema = z.object({
  openRegistration: z.boolean(),
  /** Never true without another way to sign in. */
  hidePasswordSignIn: z.boolean(),
  oidc: z.object({ label: z.string() }).nullable(),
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
  accountSchema.extend({ disabled: z.boolean(), createdAt: z.iso.datetime() }),
);
export type ManagedAccounts = z.infer<typeof managedAccountsSchema>;

/** Body of `PUT /api/admin/accounts/:id`. */
export const accountUpdateRequestSchema = z.object({ disabled: z.boolean() });
export type AccountUpdateRequest = z.infer<typeof accountUpdateRequestSchema>;
