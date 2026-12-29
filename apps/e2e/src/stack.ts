import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const port = process.env['E2E_PORT'] ?? '3100';
const oidcPort = process.env['E2E_OIDC_PORT'] ?? '3101';
const mailPort = process.env['E2E_MAIL_PORT'] ?? '3102';

/** Not `127.0.0.1`: browsers refuse passkeys at an address without a name. */
export const baseURL = `http://localhost:${port}`;

/** Address of the server that keeps the messages sent by the application. */
export const mailURL = `http://127.0.0.1:${mailPort}`;

/** Lets the browser reach the identity provider by the address that the application uses. */
export const hostRules = `MAP oidc.test:5556 127.0.0.1:${oidcPort}`;

const hasPostgresql = process.env['E2E_DATABASE'] === 'postgresql';

const environment = {
  ...process.env,
  SMI_HOST: '127.0.0.1',
  SMI_PORT: port,
  // Docker gives one of these addresses to the machine that runs the tests.
  SMI_TRUSTED_PROXIES: '10.0.0.0/8,172.16.0.0/12,192.168.0.0/16',
  OIDC_PORT: oidcPort,
  MAIL_PORT: mailPort,
  SMI_POSTGRES_PASSWORD: 'p@ss/w#rd % of the tests',
};
// A project name of its own keeps the tests away from the containers and data of a real instance.
const project = [
  'compose',
  '--project-name',
  'smi-e2e',
  '--file',
  'compose.yml',
  '--file',
  'compose.build.yml',
  ...(hasPostgresql ? ['--file', 'compose.postgresql.yml'] : []),
  '--file',
  'apps/e2e/compose.yml',
];

function compose(...args: string[]): void {
  execFileSync('docker', [...project, ...args], { cwd: root, env: environment, stdio: 'inherit' });
}

/** Builds the image, then waits until the application reports itself healthy. */
export function start(): void {
  compose('up', '--build', '--wait');
}

/** Removes the container and starts a new one on the same volume, as an update does. */
export function replaceContainer(): void {
  compose('down');
  compose('up', '--wait');
}

/** Removes the container, its data and its image. */
export function destroy(): void {
  compose('down', '--volumes', '--rmi', 'local');
}
