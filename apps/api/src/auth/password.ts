import { argon2, randomBytes, timingSafeEqual, type Argon2Parameters } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(argon2);

// Minimum recommended by OWASP for Argon2id, which small home servers can afford.
const cost = { memory: 19_456, passes: 2, parallelism: 1 };
const tagLength = 32;

function parameters(password: string, nonce: Buffer, settings: typeof cost): Argon2Parameters {
  // The same accented letter can be typed as one or two characters, depending on the device.
  return { message: password.normalize('NFC'), nonce, tagLength, ...settings };
}

const encode = (bytes: Buffer) => bytes.toString('base64').replace(/=+$/, '');

/** Hashes a password in the standard PHC format, which keeps the cost next to the result. */
export async function hashPassword(password: string): Promise<string> {
  const nonce = randomBytes(16);
  const tag = await derive('argon2id', parameters(password, nonce, cost));
  const { memory, passes, parallelism } = cost;
  const settings = `m=${String(memory)},t=${String(passes)},p=${String(parallelism)}`;
  return `$argon2id$v=19$${settings}$${encode(nonce)}$${encode(tag)}`;
}

const format = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([^$]+)\$([^$]+)$/;

// Hash of nothing: no password can match it.
const placeholder = `$argon2id$v=19$m=${String(cost.memory)},t=${String(cost.passes)},p=${String(cost.parallelism)}$${encode(randomBytes(16))}$${encode(randomBytes(tagLength))}`;

/**
 * Compares a password with a stored hash. Without a hash, it takes the same time and fails,
 * so that the response time does not reveal which accounts exist.
 */
export async function verifyPassword(
  password: string,
  storedHash: string | undefined,
): Promise<boolean> {
  const match = format.exec(storedHash ?? placeholder);
  if (!match) throw new Error('Unreadable password hash');
  const [, memory, passes, parallelism, nonce = '', tag = ''] = match;
  const settings = {
    memory: Number(memory),
    passes: Number(passes),
    parallelism: Number(parallelism),
  };
  const actual = await derive(
    'argon2id',
    parameters(password, Buffer.from(nonce, 'base64'), settings),
  );
  const expected = Buffer.from(tag, 'base64');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
