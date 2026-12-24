import {
  passkeyOptionsSchema,
  passkeysSchema,
  sessionStateSchema,
  type PasskeyCreationRequest,
  type SignInOptions,
} from '@smi/schemas';
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
  WebAuthnError,
  type PublicKeyCredentialCreationOptionsJSON,
} from '@simplewebauthn/browser';
import { queryOptions } from '@tanstack/react-query';
import { describeError, send, sendAndRead } from '@/lib/api';
import { describeDevice } from '@/lib/device';

/** Browsers only accept passkeys at the address for which they were created. */
export const canUsePasskeys = (options: SignInOptions | undefined) =>
  options?.passkeyOrigin === window.location.origin && browserSupportsWebAuthn();

export const passkeysQuery = queryOptions({
  queryKey: ['account', 'passkeys'],
  queryFn: ({ signal }) => sendAndRead(passkeysSchema, '/api/account/passkeys', { signal }),
});

export async function signInWithPasskey() {
  const options = await sendAndRead(passkeyOptionsSchema, '/api/passkeys/sign-in/options', {
    method: 'POST',
  });
  const credential = await startAuthentication({
    optionsJSON: options,
  });
  return sendAndRead(sessionStateSchema, '/api/passkeys/sign-in', {
    method: 'POST',
    body: { credential },
  });
}

export async function addPasskey(body: PasskeyCreationRequest): Promise<void> {
  const options = await sendAndRead(passkeyOptionsSchema, '/api/account/passkeys/options', {
    method: 'POST',
    body,
  });
  const credential = await startRegistration({
    // Written by the library of the server for this one.
    optionsJSON: options as unknown as PublicKeyCredentialCreationOptionsJSON,
  });
  await send('/api/account/passkeys', {
    method: 'POST',
    body: { credential, name: describeDevice(navigator.userAgent) },
  });
}

export const deletePasskey = (id: string) =>
  send(`/api/account/passkeys/${encodeURIComponent(id)}`, { method: 'DELETE' });

/** Explains a failure of the server, of the browser or of the device. */
export function describePasskeyError(error: unknown): string {
  if (error instanceof WebAuthnError && error.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED')
    return 'Cet appareil a déjà une passkey pour votre compte.';
  // Browsers do not tell apart a refusal, a delay and a device without any passkey.
  if (error instanceof Error && ['NotAllowedError', 'AbortError'].includes(error.name))
    return 'La demande a été annulée, a expiré, ou cet appareil n’a pas de passkey utilisable.';
  if (error instanceof WebAuthnError)
    return 'Cet appareil ne peut pas utiliser de passkey avec cette application.';
  return describeError(error);
}
