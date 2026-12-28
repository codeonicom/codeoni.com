// The list of what the Lab holds, checked against the folders. Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { LAB_ITEMS, labAddress, labItemNamed } from '../../Source/assets/lab/lab-items.js';
import { PAGES } from '../../Source/assets/scripts/site-pages.js';

const LAB = new URL('../../Source/assets/lab/', import.meta.url);
const folders = readdirSync(LAB, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

test('every item in the Lab has its folder, and every folder is listed', () => {
  assert.deepEqual(LAB_ITEMS.map((item) => item.folder).sort(), folders.sort());
});

test('items are listed in the order they were added', () => {
  const days = LAB_ITEMS.map((item) => item.added);
  assert.deepEqual(days, [...days].sort());
});

test('every item has a name and a summary', () => {
  for (const item of LAB_ITEMS) {
    assert.ok(item.name && item.summary, item.folder);
  }
});

test('every item has a page of its own, and every Lab page names an item', () => {
  for (const item of LAB_ITEMS) {
    const page = PAGES[labAddress(item)];
    assert.ok(page, 'no page at ' + labAddress(item));
    assert.equal(page.view, 'lab');
    assert.equal(page.labItem, item.folder);
  }
  const named = Object.values(PAGES)
    .filter((page) => page.labItem)
    .map((page) => page.labItem);
  assert.deepEqual(named.sort(), LAB_ITEMS.map((item) => item.folder).sort());
});

test('every post an item links to is a blog post', () => {
  for (const item of LAB_ITEMS) {
    for (const post of item.posts) assert.ok(PAGES[post.address]?.posted, post.address);
  }
});

test('the Lab opens its newest item when none is named', () => {
  assert.equal(labItemNamed(undefined), LAB_ITEMS.at(-1));
  assert.equal(labItemNamed('cat-and-crumbs').folder, 'cat-and-crumbs');
});
