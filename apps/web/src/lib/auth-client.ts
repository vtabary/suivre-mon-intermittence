import { passkeyClient } from '@better-auth/passkey/client';
import { createAuthClient } from 'better-auth/client';
import { adminClient, twoFactorClient } from 'better-auth/client/plugins';
import { ApiError, defaultTimeout } from '@/lib/api';

/** Calls the routes of Better Auth. The server only opens some of them: see its `routes/auth.ts`. */
export const authClient = createAuthClient({
  plugins: [adminClient(), twoFactorClient(), passkeyClient()],
  fetchOptions: { timeout: defaultTimeout },
});

interface Answer<Data> {
  data: Data | null;
  error: { code?: string | undefined; status?: number } | null;
}

/** Waits for an answer that can be empty, and throws the same errors as `send`. */
export async function askOptional<Data>(request: Promise<Answer<Data>>): Promise<Data | null> {
  const { data, error } = await request;
  if (error?.code !== undefined) throw new ApiError(error.code);
  // The only refusal that the library does not name.
  if (error?.status === 429) throw new ApiError('TOO_MANY_ATTEMPTS');
  if (error) throw new Error(`Unexpected answer from the server: ${String(error.status)}`);
  return data;
}

export async function ask<Data>(request: Promise<Answer<Data>>): Promise<Data> {
  const data = await askOptional(request);
  if (data === null) throw new Error('Empty answer from the server');
  return data;
}
