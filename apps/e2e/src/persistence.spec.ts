import { expect, test } from '@playwright/test';
import { replaceContainer, runInContainer } from './stack.ts';

const openDatabase = `const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('/data/smi.sqlite');`;

// The application stores nothing yet, so the test leaves its own mark in the database file.
// To be replaced with data entered in the interface as soon as there is some.
test('keeps the data when the container is replaced', async ({ page }) => {
  test.setTimeout(120_000);
  runInContainer(`${openDatabase} db.exec('PRAGMA user_version = 507');`);

  replaceContainer();

  const version = runInContainer(
    `${openDatabase} console.log(db.prepare('PRAGMA user_version').get().user_version);`,
  );
  expect(version).toBe('507');
  await page.goto('/');
  await expect(page.getByText('En service')).toBeVisible();
});
