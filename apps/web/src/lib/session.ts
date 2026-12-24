import {
  sessionStateSchema,
  signInOptionsSchema,
  type Account,
  type SessionState,
} from '@smi/schemas';
import { queryOptions, useQuery, type QueryClient } from '@tanstack/react-query';
import { sendAndRead } from '@/lib/api';
import { ask, authClient } from '@/lib/auth-client';

export const registrationPath = '/inscription';

const sessionKey = ['session'];

const accountId = (state: SessionState | undefined) =>
  state?.status === 'signed-in' ? state.account.id : undefined;

/** Forgets the data of an account as soon as another one, or nobody, is signed in. */
function forgetPreviousAccount(client: QueryClient, next: SessionState): void {
  const previous = accountId(client.getQueryData<SessionState>(sessionKey));
  if (previous === undefined || previous === accountId(next)) return;
  client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== sessionKey[0] });
}

export const readSession = (signal?: AbortSignal) =>
  sendAndRead(sessionStateSchema, '/api/auth/session-state', signal && { signal });

export const sessionQuery = queryOptions({
  queryKey: sessionKey,
  queryFn: async ({ client, signal }) => {
    const state = await readSession(signal);
    forgetPreviousAccount(client, state);
    return state;
  },
});

/** What the instance offers to visitors. */
export const signInOptionsQuery = queryOptions({
  queryKey: ['sign-in-options'],
  queryFn: ({ signal }) => sendAndRead(signInOptionsSchema, '/api/sign-in-options', { signal }),
});

/** Returns the signed-in account, if any. */
export function useAccount(): Account | undefined {
  const { data } = useQuery(sessionQuery);
  return data?.status === 'signed-in' ? data.account : undefined;
}

export function setSession(client: QueryClient, state: SessionState): void {
  // An older answer still on its way must not replace this one.
  void client.cancelQueries({ queryKey: sessionKey });
  forgetPreviousAccount(client, state);
  client.setQueryData(sessionKey, state);
}

interface Credentials {
  email: string;
  password: string;
}

export async function signIn(credentials: Credentials): Promise<SessionState> {
  await ask(authClient.signIn.email(credentials));
  // The account can also require a code.
  return readSession();
}

/** Creates an account. The first one of an instance becomes its administrator. */
export async function signUp({
  invitationToken,
  ...credentials
}: Credentials & { invitationToken?: string }): Promise<SessionState> {
  const body = {
    name: '',
    ...credentials,
    ...(invitationToken !== undefined && { invitationToken }),
  };
  await ask(authClient.signUp.email(body));
  return readSession();
}

export const signOut = () => ask(authClient.signOut());
