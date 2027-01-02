import { openPostgresql, openSqlite } from '@smi/db';
import { buildApp } from './app.ts';
import { loadSecret } from './auth/secret.ts';
import { loadConfig } from './config.ts';

const config = loadConfig(process.env);
const database = await (config.databaseUrl === undefined
  ? openSqlite(config.databasePath)
  : openPostgresql(config.databaseUrl));
const app = buildApp({
  database,
  secret: loadSecret(config.secretPath),
  webFolder: config.webFolder,
  trustedProxies: config.trustedProxies,
  hsts: config.hsts,
  oidc: config.oidc,
  passkeys: config.passkeys,
  email: config.email,
  turnstile: config.turnstile,
  matomo: config.matomo,
  logger: { level: config.logLevel },
});
app.addHook('onClose', () => database.close());

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  // Finish pending requests and close the database before exiting.
  process.once(signal, () => void app.close());
}

try {
  await app.listen({ host: config.host, port: config.port });
} catch (error) {
  app.log.fatal(error, 'The server could not start');
  process.exitCode = 1;
  await app.close();
}
