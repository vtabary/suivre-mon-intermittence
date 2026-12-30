import { z } from 'zod';

const payloadSchema = z.object({
  userId: z.string(),
  /** Address of the account when the link was created. */
  email: z.string(),
  /** Address that replaces it. Without it, the link only confirms the address. */
  updateTo: z.string().optional(),
});
export type LinkToken = z.infer<typeof payloadSchema>;

/** Reads what a link to an address does. The library checks its signature afterwards. */
export function readLinkToken(token: unknown): LinkToken | undefined {
  try {
    const payload = Buffer.from(String(token).split('.')[1] ?? '', 'base64url').toString();
    return payloadSchema.safeParse(JSON.parse(payload)).data;
  } catch {
    return undefined;
  }
}
