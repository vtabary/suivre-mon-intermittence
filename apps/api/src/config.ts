import { resolve } from 'node:path';
import { z } from 'zod';
import { emailSchema, smtpSecurities } from '@smi/schemas';
import { oidcCallbackPath, type OidcConfig } from './auth/oidc-config.ts';
import { readPasskeys, type PasskeyConfig } from './auth/passkey-config.ts';
import type { TurnstileConfig } from './auth/turnstile.ts';
import { defaultSmtpPorts, type EmailConfig } from './email/email-config.ts';
import { matomoEndpointSchema, type MatomoConfig } from './matomo.ts';

const httpUrl = z.url({ protocol: /^https?$/ });
// Docker Compose passes an empty text for a setting that is missing.
const optional = <Schema extends z.ZodType>(schema: Schema) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const port = z.coerce.number().int().min(1).max(65_535);

const environmentSchema = z.object({
  // Local access only by default: exposing the server is an explicit choice.
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: port.default(3000),
  DATA_DIR: z.string().min(1).default('data'),
  DATABASE_URL: optional(
    z.url({ protocol: /^postgres(ql)?$/, error: 'Must start with postgresql://' }),
  ),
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
  // On unless the host opts out.
  HSTS: optional(z.stringbool()),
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
  SMTP_HOST: optional(z.string().trim().min(1)),
  SMTP_PORT: optional(port),
  SMTP_SECURITY: optional(z.enum(smtpSecurities)),
  SMTP_USER: optional(z.string()),
  SMTP_PASSWORD: optional(z.string()),
  SMTP_FROM: optional(emailSchema),
  TURNSTILE_SITE_KEY: optional(z.string().trim()),
  TURNSTILE_SECRET_KEY: optional(z.string().trim()),
  MATOMO_URL: optional(matomoEndpointSchema),
  MATOMO_SITE_ID: optional(z.coerce.number().int().min(1)),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export interface Config {
  host: string;
  port: number;
  /** File of SQLite, used when there is no address of PostgreSQL. */
  databasePath: string;
  /** Address of a PostgreSQL database. It can contain a password. */
  databaseUrl: string | undefined;
  secretPath: string;
  webFolder: string | undefined;
  trustedProxies: string[];
  /** Whether browsers that came over HTTPS are told to keep using it. */
  hsts: boolean;
  /** Undefined when nobody signs in with OpenID Connect. */
  oidc: OidcConfig | undefined;
  /** Undefined when the public address is missing or does not allow passkeys. */
  passkeys: PasskeyConfig | undefined;
  /** Undefined when the application sends no e-mail. */
  email: EmailConfig | undefined;
  /** Undefined when the captcha contacts no other service. */
  turnstile: TurnstileConfig | undefined;
  /** Undefined when the visits are not counted. */
  matomo: MatomoConfig | undefined;
  logLevel: string;
}

type Environment = z.output<typeof environmentSchema>;

/**
 * Error that names the settings left out. Starting without them would hide the mistake until
 * someone needs the feature.
 */
function incomplete(feature: string, required: Record<string, string | undefined>): Error {
  const missing = Object.entries(required).flatMap(([name, value]) => (value ? [] : [name]));
  return new Error(`Invalid configuration:\n${feature} also needs ${missing.join(', ')}`);
}

function readEmail(environment: Environment): EmailConfig | undefined {
  const { PUBLIC_URL, SMTP_HOST, SMTP_PORT, SMTP_SECURITY, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } =
    environment;
  if (!SMTP_HOST && !SMTP_USER && !SMTP_PASSWORD && !SMTP_FROM) return undefined;
  if (!PUBLIC_URL || !SMTP_HOST || !SMTP_FROM) {
    throw incomplete('SMTP', { PUBLIC_URL, SMTP_HOST, SMTP_FROM });
  }
  let credentials: EmailConfig['credentials'];
  // Some servers of a local network do not ask for them.
  if (SMTP_USER || SMTP_PASSWORD) {
    if (!SMTP_USER || !SMTP_PASSWORD) throw incomplete('SMTP', { SMTP_USER, SMTP_PASSWORD });
    credentials = { user: SMTP_USER, password: SMTP_PASSWORD };
  }
  const security = SMTP_SECURITY ?? 'starttls';
  return {
    host: SMTP_HOST,
    port: SMTP_PORT ?? defaultSmtpPorts[security],
    security,
    credentials,
    from: SMTP_FROM,
    publicUrl: PUBLIC_URL,
  };
}

function readOidc(environment: Environment): OidcConfig | undefined {
  const { PUBLIC_URL, OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET, OIDC_LABEL } = environment;
  if (!OIDC_ISSUER && !OIDC_CLIENT_ID && !OIDC_CLIENT_SECRET) return undefined;
  if (!PUBLIC_URL || !OIDC_ISSUER || !OIDC_CLIENT_ID || !OIDC_CLIENT_SECRET) {
    const required = { PUBLIC_URL, OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET };
    throw incomplete('OpenID Connect', required);
  }
  return {
    issuer: OIDC_ISSUER,
    clientId: OIDC_CLIENT_ID,
    clientSecret: OIDC_CLIENT_SECRET,
    label: OIDC_LABEL ?? 'OpenID',
    redirectUri: `${PUBLIC_URL}${oidcCallbackPath}`,
  };
}

function readTurnstile(environment: Environment): TurnstileConfig | undefined {
  const { TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY } = environment;
  if (!TURNSTILE_SITE_KEY && !TURNSTILE_SECRET_KEY) return undefined;
  if (!TURNSTILE_SITE_KEY || !TURNSTILE_SECRET_KEY) {
    throw incomplete('Turnstile', { TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY });
  }
  return { siteKey: TURNSTILE_SITE_KEY, secretKey: TURNSTILE_SECRET_KEY };
}

function readMatomo({ MATOMO_URL, MATOMO_SITE_ID }: Environment): MatomoConfig | undefined {
  if (!MATOMO_URL && !MATOMO_SITE_ID) return undefined;
  if (!MATOMO_URL || !MATOMO_SITE_ID) {
    throw incomplete('Matomo', { MATOMO_URL, MATOMO_SITE_ID: MATOMO_SITE_ID?.toString() });
  }
  return { endpoint: MATOMO_URL, siteId: MATOMO_SITE_ID };
}

/** Reads the server settings, and throws a readable error when one of them is invalid. */
export function loadConfig(environment: Record<string, string | undefined>): Config {
  const result = environmentSchema.safeParse(environment);
  if (!result.success) {
    throw new Error(`Invalid configuration:\n${z.prettifyError(result.error)}`);
  }
  const { HOST, PORT, DATA_DIR, DATABASE_URL, WEB_DIR, TRUSTED_PROXIES, HSTS, LOG_LEVEL } =
    result.data;
  return {
    host: HOST,
    port: PORT,
    databasePath: resolve(DATA_DIR, 'smi.sqlite'),
    databaseUrl: DATABASE_URL,
    secretPath: resolve(DATA_DIR, 'auth-secret'),
    webFolder: WEB_DIR === undefined ? undefined : resolve(WEB_DIR),
    trustedProxies: TRUSTED_PROXIES,
    hsts: HSTS ?? true,
    oidc: readOidc(result.data),
    passkeys: readPasskeys(result.data.PUBLIC_URL),
    email: readEmail(result.data),
    turnstile: readTurnstile(result.data),
    matomo: readMatomo(result.data),
    logLevel: LOG_LEVEL,
  };
}
