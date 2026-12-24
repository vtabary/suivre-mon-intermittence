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

/** Waits for an answer, and throws the same errors as `send`. */
export async function ask<Data>(request: Promise<Answer<Data>>): Promise<Data> {
  const { data, error } = await request;
  if (error?.code !== undefined) throw new ApiError(error.code);
  if (error || data === null) {
    throw new Error(`Unexpected answer from the server: ${String(error?.status)}`);
  }
  return data;
}
