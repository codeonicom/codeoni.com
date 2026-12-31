import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: [
      '**/node_modules/',
      '.wrangler/',
      'Assets/',
      // Made by snake-bot/browser/build.js from snake-bot/browser/src, which is checked.
      'snake-bot/browser/dist/',
      'Source/assets/scripts/snake-bot.js',
      // Python's own folders, on a computer where the Python bot has been set up.
      'snake-bot/.venv/',
    ],
  },
  js.configs.recommended,
  {
    // The server: Cloudflare Worker code.
    files: ['Source/worker.js', 'Source/worker/**/*.js'],
    languageOptions: { globals: { ...globals.serviceworker, HTMLRewriter: 'readonly' } },
  },
  {
    // The scripts that run in the browser.
    files: ['Source/assets/**/*.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    // CodeOni Snake Bot: a script that runs in the browser, on the game's page.
    files: ['snake-bot/browser/src/**/*.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    // A classic script, written for old browsers: no module syntax, and an unused catch variable is fine.
    files: ['Source/assets/scripts/apply-saved-look.js'],
    languageOptions: { sourceType: 'script' },
    rules: { 'no-unused-vars': ['error', { caughtErrors: 'none' }] },
  },
  {
    // The tests and this tooling: Node.
    files: [
      'tests/**/*.mjs',
      'tools/**/*.mjs',
      '*.js',
      'snake-bot/browser/build.js',
      'snake-bot/browser/tests/**/*.js',
    ],
    languageOptions: { globals: globals.node },
  },
];
