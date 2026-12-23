import { resolve } from 'node:path';
import { z } from 'zod';
import { oidcCallbackPath, type OidcConfig } from './auth/oidc-config.ts';

const httpUrl = z.url({ protocol: /^https?$/ });
// Docker Compose passes an empty text for a setting that is missing.
const optional = <Schema extends z.ZodType>(schema: Schema) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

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
  PUBLIC_URL: optional(
    httpUrl
      .refine((value) => {
        const url = URL.parse(value);
        return url?.href === `${url?.origin ?? ''}/`;
      }, 'Must not have a path')
      .transform((url) => new URL(url).origin),
  ),
  OIDC_ISSUER: optional(httpUrl.transform((url) => url.replace(/\/+$/, ''))),
  OIDC_CLIENT_ID: optional(z.string()),
  OIDC_CLIENT_SECRET: optional(z.string()),
  OIDC_LABEL: optional(z.string().trim().min(1).max(50)),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export interface Config {
  host: string;
  port: number;
  databasePath: string;
  secretPath: string;
  webFolder: string | undefined;
  trustedProxies: string[];
  /** Undefined when nobody signs in with OpenID Connect. */
  oidc: OidcConfig | undefined;
  logLevel: string;
}

type Environment = z.output<typeof environmentSchema>;

function readOidc(environment: Environment): OidcConfig | undefined {
  const { PUBLIC_URL, OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET, OIDC_LABEL } = environment;
  if (!OIDC_ISSUER && !OIDC_CLIENT_ID && !OIDC_CLIENT_SECRET) return undefined;
  // Starting without it would hide the mistake until someone tries to sign in.
  if (!PUBLIC_URL || !OIDC_ISSUER || !OIDC_CLIENT_ID || !OIDC_CLIENT_SECRET) {
    const required = { PUBLIC_URL, OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET };
    const missing = Object.entries(required).flatMap(([name, value]) => (value ? [] : [name]));
    throw new Error(`Invalid configuration:\nOpenID Connect also needs ${missing.join(', ')}`);
  }
  return {
    issuer: OIDC_ISSUER,
    clientId: OIDC_CLIENT_ID,
    clientSecret: OIDC_CLIENT_SECRET,
    label: OIDC_LABEL ?? 'OpenID',
    redirectUri: `${PUBLIC_URL}${oidcCallbackPath}`,
  };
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
    oidc: readOidc(result.data),
    logLevel: LOG_LEVEL,
  };
}
