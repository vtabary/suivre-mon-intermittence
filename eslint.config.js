import js from '@eslint/js';
import nx from '@nx/eslint-plugin';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores([
    '**/dist',
    '**/.astro',
    '**/coverage',
    '**/playwright-report',
    '**/test-results',
    '.nx',
  ]),
  js.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js'],
    ignores: ['**/vitest.config.ts'],
    plugins: { '@nx': nx },
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          // Each project declares its tag in the "nx" field of its package.json.
          // A project without a tag cannot depend on any other project.
          depConstraints: [
            {
              sourceTag: 'scope:rules',
              onlyDependOnLibsWithTags: [],
              // Calculations stay pure: no runtime dependency, only the test runner.
              allowedExternalImports: ['vitest'],
            },
            { sourceTag: 'scope:schemas', onlyDependOnLibsWithTags: ['scope:rules'] },
            { sourceTag: 'scope:db', onlyDependOnLibsWithTags: ['scope:rules', 'scope:schemas'] },
            {
              sourceTag: 'scope:api',
              onlyDependOnLibsWithTags: ['scope:rules', 'scope:schemas', 'scope:db'],
            },
            {
              sourceTag: 'scope:web',
              onlyDependOnLibsWithTags: ['scope:rules', 'scope:schemas'],
            },
            // End-to-end tests only know the application through its interface.
            { sourceTag: 'scope:e2e', onlyDependOnLibsWithTags: [] },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
  },
  {
    // The module boundaries rule ignores Node.js built-ins.
    files: ['libs/rules/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^node:', message: 'Calculations must stay pure.' }] },
      ],
    },
  },
  prettier,
);
