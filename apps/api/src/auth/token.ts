import { createHash, randomBytes } from 'node:crypto';

/** Creates a secret that cannot be guessed, and that can be written in a link. */
export const createToken = () => randomBytes(32).toString('base64url');

/** The token is random and long: unlike a password, a fast hash is enough to protect it. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
