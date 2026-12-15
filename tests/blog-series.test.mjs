// The series of blog posts. Run with:  node --test tests
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, SERIES } from '../Source/assets/scripts/site-pages.js';

const everyPath = Object.values(SERIES).flat();

test('every part of a series is a blog post', () => {
  for (const path of everyPath) assert.ok(PAGES[path] && PAGES[path].posted, path);
});

test('a post is in one series at most, and once', () => {
  assert.equal(new Set(everyPath).size, everyPath.length);
});
