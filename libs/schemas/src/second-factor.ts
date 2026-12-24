import { z } from 'zod';
import { existingPasswordSchema } from './auth.ts';

/** Body of the routes that ask for the password again before a sensitive change. */
export const passwordConfirmationSchema = z.object({ password: existingPasswordSchema });
export type PasswordConfirmation = z.infer<typeof passwordConfirmationSchema>;

// Applications and people often write codes in groups.
const codeSchema = z
  .string()
  .max(50)
  .transform((code) => code.replace(/\s/g, ''));

/** Body of `POST /api/session/two-factor`, which ends a sign-in. */
export const twoFactorCodeSchema = z.object({
  /** Code of the authenticator application, or one of the backup codes. */
  kind: z.enum(['app', 'backup']),
  code: codeSchema,
});
export type TwoFactorCode = z.input<typeof twoFactorCodeSchema>;

/** Body of `PUT /api/account/two-factor`, which proves that the application works. */
export const twoFactorActivationSchema = z.object({ code: codeSchema });
export type TwoFactorActivation = z.input<typeof twoFactorActivationSchema>;

/** Response of `POST /api/account/two-factor/backup-codes`. They are never given again. */
export const backupCodesSchema = z.object({ backupCodes: z.array(z.string()) });
export type BackupCodes = z.infer<typeof backupCodesSchema>;

/** Response of `POST /api/account/two-factor`. Nothing is required until the activation. */
export const twoFactorSetupSchema = backupCodesSchema.extend({
  /** Address that the authenticator application reads in a QR code. */
  uri: z.url({ protocol: /^otpauth$/ }),
  /** Same secret, to type by hand. */
  key: z.string(),
});
export type TwoFactorSetup = z.infer<typeof twoFactorSetupSchema>;

/** Response of the routes that start using a passkey, meant for the browser. */
export const passkeyOptionsSchema = z.looseObject({ challenge: z.string() });
export type PasskeyOptions = z.infer<typeof passkeyOptionsSchema>;

/** Body of `POST /api/account/passkeys/options`. An account without a password has none to give. */
export const passkeyCreationRequestSchema = passwordConfirmationSchema.partial();
export type PasskeyCreationRequest = z.infer<typeof passkeyCreationRequestSchema>;

/** Answer of the device, checked in detail by the library. */
const credentialSchema = z.object({
  id: z.string().min(1).max(2000),
  rawId: z.string(),
  type: z.literal('public-key'),
  clientExtensionResults: z.looseObject({}),
});

/** Body of `POST /api/passkeys/sign-in`. */
export const passkeySignInRequestSchema = z.object({
  credential: credentialSchema.extend({
    response: z.object({
      clientDataJSON: z.string(),
      authenticatorData: z.string(),
      signature: z.string(),
      userHandle: z.string().exactOptional(),
    }),
  }),
});
export type PasskeySignInRequest = z.infer<typeof passkeySignInRequestSchema>;

/** Body of `POST /api/account/passkeys`. */
export const passkeyRegistrationSchema = z.object({
  /** Helps to recognize the passkey later. */
  name: z.string().trim().min(1).max(100),
  credential: credentialSchema.extend({
    response: z.object({
      clientDataJSON: z.string(),
      attestationObject: z.string(),
      transports: z.array(z.string().max(20)).max(10).exactOptional(),
    }),
  }),
});
export type PasskeyRegistration = z.infer<typeof passkeyRegistrationSchema>;

/** Response of `GET /api/account/passkeys`, oldest first. */
export const passkeysSchema = z.array(
  z.object({ id: z.string(), name: z.string(), createdAt: z.iso.datetime() }),
);
export type Passkeys = z.infer<typeof passkeysSchema>;
