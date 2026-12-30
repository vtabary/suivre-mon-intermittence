import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Adds up the coverage of every project, measured by `pnpm test`, and refuses a rate lower than the
// one of `coverage.json`, which the badge of the README also reads. A better rate becomes the new
// minimum: outside the CI, the file is updated and must be committed.
const root = join(import.meta.dirname, '..');
const recordPath = join(root, 'coverage.json');
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));

let covered = 0;
let total = 0;
for (const config of globSync('{apps,libs}/*/vitest.config.ts', { cwd: root }).sort()) {
  const project = join(config, '..');
  const { statements } = read(join(root, project, 'coverage/coverage-summary.json')).total;
  console.log(`${project}: ${statements.pct} % (${statements.covered}/${statements.total})`);
  covered += statements.covered;
  total += statements.total;
}

// Rounded down, so that the recorded rate is never better than the real one.
const rate = Math.floor((covered / total) * 10_000) / 100;
const { statements: minimum } = read(recordPath);
console.log(`Total: ${rate} % of the statements, for a minimum of ${minimum} %`);

if (rate < minimum) {
  console.error('The coverage went down: add tests. See coverage/index.html in each project.');
  process.exitCode = 1;
} else if (rate > minimum) {
  // These tests also run code that the others skip: their rate cannot be the minimum of everyone.
  if (process.env.TEST_DATABASE_URL) {
    console.log('Not recorded: the reference is measured with SQLite.');
  } else if (process.env.CI) {
    console.log('::notice::The coverage went up: run `pnpm check`, then commit coverage.json.');
  } else {
    writeFileSync(recordPath, `${JSON.stringify({ statements: rate }, null, 2)}\n`);
    console.log('The coverage went up: commit coverage.json.');
  }
}
