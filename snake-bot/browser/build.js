// Joins the files in src/ into one that can be pasted into a browser's console.
// Run with:  node build.js
//
// Each file is a module. A page's console cannot follow their import lines, so
// this takes the import and export words out and puts the files one after the
// other, inside one function that keeps their names off the page.
//
// It writes dist/ and the copy the site serves, Source/assets/scripts/snake-bot.js.
//
// This only works while two things hold: every import is on one line of its own,
// and no two files use the same name at their top level. The second is checked
// here, by asking Node to read the result.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

// Every file comes after the ones it imports from.
const FILES = [
  'planner.js',
  'vision.js',
  'page.js',
  'follower.js',
  'bot.js',
  'panel.js',
  'main.js',
];

const SITE_SCRIPTS = new URL('../../Source/assets/scripts/', import.meta.url);

const pathTo = (name) => new URL(name, import.meta.url);
const read = (name) => readFileSync(pathTo(`src/${name}`), 'utf8');

const withoutModuleWords = (code) =>
  code
    .replace(/^import .*\n/gm, '')
    .replace(/^export /gm, '')
    .trim();
const withoutComments = (code) => code.replace(/^\s*\/\/.*\n/gm, '').replace(/ +\/\/ .*$/gm, '');

const joined = FILES.map(
  (name) => `// ----- ${name} -----\n\n${withoutModuleWords(read(name))}`
).join('\n\n');

// The two results, so that a test can compare them with the files that were saved.
export const bot = `// CodeOni Snake Bot. Built from snake-bot/browser/src by build.js: change the files there, not this one.\n(() => {\n'use strict';\n\n${joined}\n})();\n`;
export const bookmarklet = `javascript:${encodeURIComponent(withoutComments(bot))}`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  new Script(bot); // throws if the joined file is not good JavaScript
  writeFileSync(pathTo('dist/snake-bot.js'), bot);
  writeFileSync(
    pathTo('dist/install.html'),
    read('install.html').replace('BOOKMARKLET', bookmarklet)
  );
  // The copy that codeoni.com gives to visitors. The folder is missing when this one is used by itself.
  if (existsSync(SITE_SCRIPTS)) writeFileSync(new URL('snake-bot.js', SITE_SCRIPTS), bot);
  console.log(
    `snake-bot.js has ${bot.length} characters, and the bookmarklet ${bookmarklet.length}.`
  );
}
