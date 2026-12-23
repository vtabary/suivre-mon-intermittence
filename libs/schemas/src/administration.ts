import { z } from 'zod';
import { accountSchema } from './auth.ts';

/** Body of `PUT /api/admin/settings`, and response of `GET /api/admin/settings`. */
export const instanceSettingsSchema = z.object({ openRegistration: z.boolean() });
export type InstanceSettings = z.infer<typeof instanceSettingsSchema>;

/** Response of `GET /api/sign-in-options`: what a visitor can do without a session. */
export const signInOptionsSchema = z.object({ openRegistration: z.boolean() });
export type SignInOptions = z.infer<typeof signInOptionsSchema>;

/** Response of `GET /api/admin/accounts`, oldest first. */
export const managedAccountsSchema = z.array(
  accountSchema.extend({ disabled: z.boolean(), createdAt: z.iso.datetime() }),
);
export type ManagedAccounts = z.infer<typeof managedAccountsSchema>;

/** Body of `PUT /api/admin/accounts/:id`. */
export const accountUpdateRequestSchema = z.object({ disabled: z.boolean() });
export type AccountUpdateRequest = z.infer<typeof accountUpdateRequestSchema>;
