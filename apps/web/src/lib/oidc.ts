import { oidcFailurePath } from '@smi/schemas';
import { ask, authClient } from '@/lib/auth-client';
import { openWebsite } from '@/lib/navigation';

async function openProvider(answer: Promise<{ url?: string | undefined }>): Promise<void> {
  const { url } = await answer;
  if (url === undefined) throw new Error('The server did not give the address of the provider');
  openWebsite(url);
}

const common = { errorCallbackURL: oidcFailurePath, disableRedirect: true };

interface OidcSignIn {
  /** Provider, as the server names it. */
  provider: string;
  /** Allows creating an account when registration is closed. */
  invitationToken?: string | undefined;
}

export const signInWithOidc = ({ provider, invitationToken }: OidcSignIn) =>
  openProvider(
    ask(
      authClient.signIn.social({
        provider,
        callbackURL: '/',
        ...common,
        ...(invitationToken !== undefined && { additionalData: { invitationToken } }),
      }),
    ),
  );

export const linkOidc = (provider: string) =>
  openProvider(ask(authClient.linkSocial({ provider, callbackURL: '/reglages', ...common })));

export const unlinkOidc = (accountId: string) => ask(authClient.unlinkAccount({ accountId }));
