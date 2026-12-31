import { signInOptionsSchema, type Account } from '@smi/schemas';
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { sendAndRead } from '@/lib/api';
import { ask, askOptional, authClient } from '@/lib/auth-client';
import { withCaptcha } from '@/lib/captcha';

export type SessionState =
  /** The sign-in form confirms that an account has just been deleted. Forgotten by a reload. */
  | { status: 'signed-out'; accountDeleted?: true }
  /** The password was right, but the account also requires a code. Forgotten by a reload. */
  | { status: 'two-factor-required' }
  | { status: 'signed-in'; account: Account };

export const registrationPath = '/inscription';
export const settingsPath = '/reglages';
export const emailFormPath = `${settingsPath}/adresse-e-mail`;
export const aboutPath = '/a-propos';
/** Only linked from a phone: the side column shows the same pages. */
export const menuPath = '/menu';

const sessionKey = ['session'];

const accountId = (state: SessionState | undefined) =>
  state?.status === 'signed-in' ? state.account.id : undefined;

/** Forgets the data of an account as soon as another one, or nobody, is signed in. */
function forgetPreviousAccount(client: QueryClient, next: SessionState): void {
  const previous = accountId(client.getQueryData<SessionState>(sessionKey));
  if (previous === undefined || previous === accountId(next)) return;
  client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== sessionKey[0] });
}

export async function readSession(signal?: AbortSignal): Promise<SessionState> {
  const found = await askOptional(authClient.getSession(signal && { fetchOptions: { signal } }));
  if (!found) return { status: 'signed-out' };
  const { id, email, role, emailVerified } = found.user;
  return {
    status: 'signed-in',
    account: {
      id,
      email,
      role: role === 'admin' ? 'admin' : 'member',
      emailConfirmed: emailVerified,
    },
  };
}

export const sessionQuery = queryOptions({
  queryKey: sessionKey,
  queryFn: async ({ client, signal }) => {
    const state = await readSession(signal);
    // Someone who comes back from their authenticator application has not signed in yet, and the
    // confirmation of a deletion must stay on the screen.
    const current = client.getQueryData<SessionState>(sessionKey);
    if (state.status === 'signed-out' && current && current.status !== 'signed-in') return current;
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
  const answer = await withCaptcha((options) => ask(authClient.signIn.email(credentials, options)));
  if ('twoFactorRedirect' in answer) return { status: 'two-factor-required' };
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
  await withCaptcha((options) => ask(authClient.signUp.email(body, options)));
  return readSession();
}

/** Signs this device out, then returns to the sign-in form. */
export function useSignOut() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => ask(authClient.signOut()),
    onSuccess: () => {
      setSession(client, { status: 'signed-out' });
    },
  });
}
