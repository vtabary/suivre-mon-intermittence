import { expect, type APIRequestContext } from '@playwright/test';
import { mailURL } from './stack.ts';

/** Waits for a message, and returns the link that it contains. */
export async function receiveLink(
  request: APIRequestContext,
  to: string,
  subject: string,
): Promise<string> {
  const params = { query: `to:"${to}" subject:"${subject}"` };
  let id = '';
  await expect(async () => {
    const response = await request.get(`${mailURL}/api/v1/search`, { params });
    const { messages } = (await response.json()) as { messages: { ID: string }[] };
    // Most recent first.
    id = messages[0]?.ID ?? '';
    expect(id).not.toBe('');
  }).toPass({ timeout: 10_000 });
  const response = await request.get(`${mailURL}/api/v1/message/${id}`);
  const { Text } = (await response.json()) as { Text: string };
  return /^https?:\S+$/m.exec(Text)?.[0] ?? '';
}
