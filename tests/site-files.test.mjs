// The files a page is made of. Run with:  npm test
// Every page in PAGES needs its file in assets/pages/, and every script the
// site serves must be listed in worker/site-files.js, or it would be fetched
// at an address without a version and could go stale in a visitor's browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { PAGES } from '../Source/assets/scripts/site-pages.js';
import {
  SCRIPTS_FOR_EVERY_PAGE,
  SCRIPTS_FOR_SOME_PAGES,
  SCRIPTS_OUTSIDE_THE_MAP,
  deployVersion,
  importMapText,
  preloadTags,
  withVersion,
} from '../Source/worker/site-files.js';

const ASSETS = new URL('../Source/assets/', import.meta.url);
const listed = [...SCRIPTS_FOR_EVERY_PAGE, ...SCRIPTS_FOR_SOME_PAGES, ...SCRIPTS_OUTSIDE_THE_MAP];
// The Lab keeps each item's scripts in a folder of its own, so it is read with its subfolders.
const onDisk = ['scripts', 'games', 'lab'].flatMap((folder) =>
  readdirSync(new URL(folder + '/', ASSETS), { recursive: true })
    .map((name) => name.replaceAll('\\', '/'))
    .filter((name) => name.endsWith('.js'))
    .map((name) => folder + '/' + name)
);

test('every script file is listed in site-files.js, once', () => {
  assert.deepEqual(
    onDisk.filter((file) => !listed.includes(file)),
    []
  );
  assert.equal(new Set(listed).size, listed.length);
});

test('every script listed in site-files.js is a file', () => {
  assert.deepEqual(
    listed.filter((file) => !onDisk.includes(file)),
    []
  );
});

test('a script loaded on every page only needs scripts that are loaded on every page', () => {
  for (const file of SCRIPTS_FOR_EVERY_PAGE) {
    const code = readFileSync(new URL(file, ASSETS), 'utf8');
    // Lines such as:  import { byId } from './dom.js';   (not the import('./x.js') of a script fetched later)
    for (const [, needed] of code.matchAll(/^(?:import|\} from) .*?'\.\/([^']+)';$/gm))
      assert.ok(
        SCRIPTS_FOR_EVERY_PAGE.includes('scripts/' + needed),
        file + ' needs ' + needed + ', which is not loaded on every page'
      );
  }
});

test('every page in PAGES has its file in assets/pages, and so do the pages without a fixed address', () => {
  const views = [...new Set(Object.values(PAGES).map((page) => page.view))];
  for (const view of [...views, 'link', 'admin-links', 'admin-counts', 'not-found'])
    assert.ok(existsSync(new URL('pages/' + view + '.html', ASSETS)), view + '.html is missing');
});

test('the frame has the place where a page goes, and the tags the server fills in', () => {
  const frame = readFileSync(new URL('../index.html', ASSETS), 'utf8');
  assert.ok(frame.includes('<main id="main" tabindex="-1"><!--page--></main>'));
  for (const id of ['import-map', 'page-facts', 'page-data', 'visits'])
    assert.ok(frame.includes('id="' + id + '"'), id);
});

test('the version comes from the deploy, and there is none without one', () => {
  assert.equal(deployVersion({}), null);
  assert.equal(deployVersion({ CF_VERSION_METADATA: { id: '' } }), null);
  assert.equal(
    deployVersion({ CF_VERSION_METADATA: { id: '1a2b3c4d-5e6f-7a8b-9c0d-112233445566' } }),
    '1a2b3c4d5e'
  );
});

test('the import map gives every script its address with the version', () => {
  const { imports } = JSON.parse(importMapText('v9'));
  assert.equal(imports['/assets/scripts/dom.js'], '/assets/scripts/dom.js?v=v9');
  assert.equal(imports['/assets/games/reversi.js'], '/assets/games/reversi.js?v=v9');
  assert.equal(
    Object.keys(imports).length,
    SCRIPTS_FOR_EVERY_PAGE.length + SCRIPTS_FOR_SOME_PAGES.length
  );
  assert.equal(withVersion('/a.css', 'v9'), '/a.css?v=v9');
});

test('the page asks at once for every always-needed script and for its numbers', () => {
  const tags = preloadTags('v9');
  for (const file of SCRIPTS_FOR_EVERY_PAGE)
    assert.ok(tags.includes('rel="modulepreload" href="/assets/' + file + '?v=v9"'), file);
  assert.ok(tags.includes('href="/api/state"'));
});
