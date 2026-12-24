import type { SignInOptions } from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { ask, authClient } from '@/lib/auth-client';
import { send } from '@/lib/api';
import { describeDevice } from '@/lib/device';
import { readSession } from '@/lib/session';

/** Browsers only accept passkeys at the address for which they were created. */
export const canUsePasskeys = (options: SignInOptions | undefined) =>
  options?.passkeyOrigin === window.location.origin && 'PublicKeyCredential' in window;

export const passkeysQuery = queryOptions({
  queryKey: ['account', 'passkeys'],
  queryFn: () =>
    ask(
      authClient.$fetch<{ id: string; name: string; createdAt: Date }[]>(
        '/passkey/list-user-passkeys',
      ),
    ),
});

export async function signInWithPasskey() {
  await ask(authClient.signIn.passkey());
  return readSession();
}

/** An account without a password has none to give. */
export async function addPasskey(password: string | undefined): Promise<void> {
  if (password !== undefined) {
    await send('/api/auth/confirm-password', { method: 'POST', body: { password } });
  }
  await ask(authClient.passkey.addPasskey({ name: describeDevice(navigator.userAgent) }));
}

export const deletePasskey = (id: string) =>
  ask(authClient.$fetch('/passkey/delete-passkey', { method: 'POST', body: { id } }));
