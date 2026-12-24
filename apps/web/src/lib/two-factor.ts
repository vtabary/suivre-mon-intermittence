import { ask, authClient } from '@/lib/auth-client';
import { readSession } from '@/lib/session';

export interface TwoFactorSetup {
  /** Address that the authenticator application reads in a QR code. */
  uri: string;
  /** Same secret, to type by hand. */
  key: string;
  backupCodes: string[];
}

interface TwoFactorCode {
  /** Code of the authenticator application, or one of the backup codes. */
  kind: 'app' | 'backup';
  code: string;
}

/** Ends a sign-in, or proves that a new application works. */
export async function enterTwoFactorCode({ kind, code: typed }: TwoFactorCode) {
  // Applications and people often write codes in groups.
  const code = typed.replace(/\s/g, '');
  await (kind === 'app'
    ? ask(authClient.twoFactor.verifyTotp({ code }))
    : ask(authClient.twoFactor.verifyBackupCode({ code })));
  return readSession();
}

/** Prepares an application. Nothing is required until its first code. */
export async function prepareTwoFactor(password: string): Promise<TwoFactorSetup> {
  const setup = await ask(authClient.twoFactor.enable({ password, method: 'totp' }));
  if (setup.method !== 'totp') throw new Error('The server did not prepare an application');
  const key = new URL(setup.totpURI).searchParams.get('secret') ?? '';
  return { uri: setup.totpURI, key, backupCodes: setup.backupCodes };
}

export const disableTwoFactor = (password: string) =>
  ask(authClient.twoFactor.disable({ password }));

export const renewBackupCodes = (password: string) =>
  ask(authClient.twoFactor.generateBackupCodes({ password }));
