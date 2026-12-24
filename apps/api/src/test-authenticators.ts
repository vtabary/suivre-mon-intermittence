import { createHash, createHmac, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import type { PasskeyConfig } from './auth/passkey-config.ts';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Reads the key of an authenticator application, written in base 32. */
export function decodeKey(key: string): Buffer {
  let bits = '';
  for (const letter of key) bits += alphabet.indexOf(letter).toString(2).padStart(5, '0');
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((byte) => parseInt(byte, 2)));
}

/** Computes the code that an authenticator application displays (RFC 6238). */
export function readCode(key: string, time = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 30_000)));
  const digest = createHmac('sha1', decodeKey(key)).update(counter).digest();
  const offset = (digest.at(-1) ?? 0) & 15;
  const number = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(number % 1_000_000).padStart(6, '0');
}

type CborValue = number | string | Buffer | Map<number | string, CborValue>;

/** Encodes the few kinds of values that a passkey needs. */
function encodeCbor(value: CborValue): Buffer {
  const head = (kind: number, size: number) => {
    if (size < 24) return Buffer.from([(kind << 5) | size]);
    if (size < 256) return Buffer.from([(kind << 5) | 24, size]);
    return Buffer.from([(kind << 5) | 25, size >> 8, size & 255]);
  };
  if (typeof value === 'number') return value < 0 ? head(1, -1 - value) : head(0, value);
  if (typeof value === 'string') return Buffer.concat([head(3, value.length), Buffer.from(value)]);
  if (Buffer.isBuffer(value)) return Buffer.concat([head(2, value.length), value]);
  const entries = [...value].flatMap(([key, item]) => [encodeCbor(key), encodeCbor(item)]);
  return Buffer.concat([head(5, value.size), ...entries]);
}

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest();

interface Ceremony {
  /** Address of the page that asks for the passkey. */
  origin?: string;
  /** Whether the device checked a fingerprint, a face or a PIN. */
  verified?: boolean;
}

/** Device of a test, with a single passkey. */
export class TestPasskey {
  readonly #config: PasskeyConfig;
  readonly #id = randomBytes(16);
  readonly #keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  #counter = 0;

  constructor(config: PasskeyConfig) {
    this.#config = config;
  }

  #describe(type: string, challenge: string, { origin = this.#config.origin }: Ceremony): Buffer {
    return Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  }

  #authenticatorData({ verified = true }: Ceremony, credential?: Buffer): Buffer {
    this.#counter += 1;
    const counter = Buffer.alloc(4);
    counter.writeUInt32BE(this.#counter);
    const flags = 0x01 | (verified ? 0x04 : 0) | (credential ? 0x40 : 0);
    const start = [sha256(this.#config.domain), Buffer.from([flags]), counter];
    return Buffer.concat(credential ? [...start, credential] : start);
  }

  #answer(response: Record<string, Buffer>) {
    const id = this.#id.toString('base64url');
    const encoded = Object.entries(response).map(([name, bytes]) => [
      name,
      bytes.toString('base64url'),
    ]);
    return {
      id,
      rawId: id,
      type: 'public-key',
      clientExtensionResults: {},
      response: Object.fromEntries(encoded) as Record<string, string>,
    };
  }

  create(challenge: string, ceremony: Ceremony = {}) {
    const { x = '', y = '' } = this.#keys.publicKey.export({ format: 'jwk' });
    const publicKey = new Map<number, CborValue>([
      [1, 2],
      [3, -7],
      [-1, 1],
      [-2, Buffer.from(x, 'base64url')],
      [-3, Buffer.from(y, 'base64url')],
    ]);
    const idLength = Buffer.from([0, this.#id.length]);
    const credential = [Buffer.alloc(16), idLength, this.#id, encodeCbor(publicKey)];
    const attestation = new Map<string, CborValue>([
      ['fmt', 'none'],
      ['attStmt', new Map()],
      ['authData', this.#authenticatorData(ceremony, Buffer.concat(credential))],
    ]);
    return this.#answer({
      clientDataJSON: this.#describe('webauthn.create', challenge, ceremony),
      attestationObject: encodeCbor(attestation),
    });
  }

  signIn(challenge: string, ceremony: Ceremony = {}) {
    const clientDataJSON = this.#describe('webauthn.get', challenge, ceremony);
    const authenticatorData = this.#authenticatorData(ceremony);
    const signed = Buffer.concat([authenticatorData, sha256(clientDataJSON)]);
    const signature = sign('sha256', signed, this.#keys.privateKey);
    return this.#answer({ clientDataJSON, authenticatorData, signature });
  }
}
