import { z } from 'zod';

/** Response of `GET /api/account/sign-in-methods`. */
export const signInMethodsSchema = z.object({
  password: z.boolean(),
  /** Null when no provider is configured. */
  oidc: z
    .object({
      label: z.string(),
      /** Identifies the link with the provider, to remove it. Null when there is none. */
      accountId: z.string().nullable(),
    })
    .nullable(),
  /** Null when no authenticator application protects the account. */
  twoFactor: z.object({ backupCodesLeft: z.number() }).nullable(),
});
export type SignInMethods = z.infer<typeof signInMethodsSchema>;
