// The list of what the Lab holds, checked against the folders. Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { LAB_ITEMS } from '../../Source/assets/lab/lab-items.js';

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
