import { oidcRedirectSchema, type OidcSignInRequest } from '@smi/schemas';
import { send, sendAndRead } from '@/lib/api';
import { openWebsite } from '@/lib/navigation';

/** The server sends the browser here when the exchange with the provider fails. */
export const oidcFailurePath = '/connexion-externe';

async function openProvider(path: string, body?: OidcSignInRequest): Promise<void> {
  const { url } = await sendAndRead(oidcRedirectSchema, path, {
    method: 'POST',
    ...(body && { body }),
  });
  openWebsite(url);
}

export const signInWithOidc = (body: OidcSignInRequest) => openProvider('/api/oidc/sign-in', body);

export const linkOidc = () => openProvider('/api/account/oidc');

export const unlinkOidc = () => send('/api/account/oidc', { method: 'DELETE' });
