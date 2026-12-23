import {
  sessionStateSchema,
  signInOptionsSchema,
  type Account,
  type SessionState,
  type SetupRequest,
  type SignInRequest,
  type SignUpRequest,
} from '@smi/schemas';
import { queryOptions, useQuery, type QueryClient } from '@tanstack/react-query';
import { send, sendAndRead } from '@/lib/api';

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

export const sessionQuery = queryOptions({
  queryKey: sessionKey,
  queryFn: async ({ client, signal }) => {
    const state = await sendAndRead(sessionStateSchema, '/api/session', { signal });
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

export const signIn = (body: SignInRequest) =>
  sendAndRead(sessionStateSchema, '/api/session', { method: 'POST', body });

export const setUp = (body: SetupRequest) =>
  sendAndRead(sessionStateSchema, '/api/setup', { method: 'POST', body });

export const signUp = (body: SignUpRequest) =>
  sendAndRead(sessionStateSchema, '/api/accounts', { method: 'POST', body });

export const signOut = () => send('/api/session', { method: 'DELETE' });
