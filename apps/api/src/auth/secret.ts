import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createToken } from './token.ts';

/** Reads the key that signs the cookies, creating it on first launch. */
export function loadSecret(filePath: string): string {
  mkdirSync(dirname(filePath), { recursive: true, mode: 0o700 });
  try {
    // Fails if the file exists, and never lets anyone else read it.
    writeFileSync(filePath, createToken(), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error;
  }
  const secret = readFileSync(filePath, 'utf8').trim();
  if (secret.length < 32) throw new Error(`The secret in ${filePath} is missing or too short`);
  return secret;
}
