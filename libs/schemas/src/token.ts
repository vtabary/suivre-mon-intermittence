import { z } from 'zod';

/** Secret of a link. Any text is accepted: an incomplete link is invalid, not a malformed request. */
export const tokenSchema = z.string().max(200);
