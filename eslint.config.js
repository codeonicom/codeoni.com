import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', '.wrangler/', 'Assets/'] },
  js.configs.recommended,
  {
    // The server: Cloudflare Worker code.
    files: ['Source/worker.js', 'Source/worker/**/*.js'],
    languageOptions: { globals: { ...globals.serviceworker, HTMLRewriter: 'readonly' } }
  },
  {
    // The scripts that run in the browser.
    files: ['Source/assets/**/*.js'],
    languageOptions: { globals: globals.browser }
  },
  {
    // The tests and this tooling: Node.
    files: ['tests/**/*.mjs', '*.js'],
    languageOptions: { globals: globals.node }
  }
];
