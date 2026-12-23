import { resolve } from 'node:path';
import { z } from 'zod';

const environmentSchema = z.object({
  // Local access only by default: exposing the server is an explicit choice.
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATA_DIR: z.string().min(1).default('data'),
  WEB_DIR: z.string().min(1).optional(),
  TRUSTED_PROXIES: z
    .string()
    .default('')
    .transform((list) =>
      list
        .split(',')
        .map((address) => address.trim())
        .filter((address) => address !== ''),
    )
    .pipe(z.array(z.union([z.ipv4(), z.ipv6(), z.cidrv4(), z.cidrv6()]))),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export interface Config {
  host: string;
  port: number;
  databasePath: string;
  secretPath: string;
  webFolder: string | undefined;
  trustedProxies: string[];
  logLevel: string;
}

/** Reads the server settings, and throws a readable error when one of them is invalid. */
export function loadConfig(environment: Record<string, string | undefined>): Config {
  const result = environmentSchema.safeParse(environment);
  if (!result.success) {
    throw new Error(`Invalid configuration:\n${z.prettifyError(result.error)}`);
  }
  const { HOST, PORT, DATA_DIR, WEB_DIR, TRUSTED_PROXIES, LOG_LEVEL } = result.data;
  return {
    host: HOST,
    port: PORT,
    databasePath: resolve(DATA_DIR, 'smi.sqlite'),
    secretPath: resolve(DATA_DIR, 'auth-secret'),
    webFolder: WEB_DIR === undefined ? undefined : resolve(WEB_DIR),
    trustedProxies: TRUSTED_PROXIES,
    logLevel: LOG_LEVEL,
  };
}
