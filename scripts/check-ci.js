import { execFileSync } from 'node:child_process';

// Refuses a release when the CI has not succeeded on the current commit, which also means that the
// commit has been pushed.
const run = (command, args) => execFileSync(command, args, { encoding: 'utf8' }).trim();

const commit = run('git', ['rev-parse', 'HEAD']);
const [latest] = JSON.parse(
  run('gh', [
    ...['run', 'list', '--workflow', 'ci.yml', '--branch', 'main', '--event', 'push'],
    ...['--commit', commit, '--limit', '1', '--json', 'status,conclusion,url'],
  ]),
);

if (latest?.conclusion !== 'success') {
  const reason = latest
    ? `the CI is "${latest.conclusion || latest.status}": ${latest.url}`
    : 'the CI has not run on it. Push it to main first.';
  console.error(`Commit ${commit.slice(0, 7)} cannot be released: ${reason}`);
  process.exit(1);
}
