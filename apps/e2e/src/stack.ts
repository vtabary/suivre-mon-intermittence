import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const port = process.env['E2E_PORT'] ?? '3100';

export const baseURL = `http://127.0.0.1:${port}`;

const environment = { ...process.env, SMI_HOST: '127.0.0.1', SMI_PORT: port };
// A project name of its own keeps the tests away from the containers and data of a real instance.
const project = ['compose', '--project-name', 'smi-e2e', '--file', 'compose.yml'];

function compose(...args: string[]): void {
  execFileSync('docker', [...project, ...args], { cwd: root, env: environment, stdio: 'inherit' });
}

/** Builds the image, then waits until the container reports itself healthy. */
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

/** Runs a script inside the container and returns its output. */
export function runInContainer(script: string): string {
  return execFileSync('docker', [...project, 'exec', '-T', 'app', 'node', '-e', script], {
    cwd: root,
    env: environment,
    encoding: 'utf8',
  }).trim();
}
