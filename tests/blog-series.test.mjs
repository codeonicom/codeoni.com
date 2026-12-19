// The series of blog posts. Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PAGES,
  SERIES,
  allSeries,
  seriesAddress,
  seriesSlug,
} from '../Source/assets/scripts/site-pages.js';

const everyPath = Object.values(SERIES).flat();

test('every part of a series is a blog post', () => {
  for (const path of everyPath) assert.ok(PAGES[path] && PAGES[path].posted, path);
});

test('a post is in one series at most, and once', () => {
  assert.equal(new Set(everyPath).size, everyPath.length);
});

test('a series has a plain name for its address on the blog page', () => {
  assert.equal(seriesSlug('Building Bingo'), 'building-bingo');
  assert.equal(seriesSlug("  Pasan's notes: part 2! "), 'pasan-s-notes-part-2');
  assert.equal(seriesAddress('Building this site'), '/blog?series=building-this-site');
});

test('no two series share a name in the address, and none is left without one', () => {
  const slugs = allSeries().map((series) => series.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const slug of slugs) assert.ok(slug);
});
