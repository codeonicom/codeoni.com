// The series of blog posts. Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PAGES,
  SERIES,
  SERIES_PROJECT,
  TAGS_THAT_BECAME_SERIES,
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

test('no post carries a tag that only repeats a series', () => {
  const repeats = new Set([
    ...Object.keys(TAGS_THAT_BECAME_SERIES),
    ...allSeries().map((series) => series.slug),
  ]);
  for (const [path, page] of Object.entries(PAGES))
    for (const tag of page.tags || []) assert.ok(!repeats.has(tag), path + ' has the tag ' + tag);
});

test('a series with a project names a series that exists and a project page that exists', () => {
  for (const [name, path] of Object.entries(SERIES_PROJECT)) {
    assert.ok(SERIES[name], name);
    assert.ok(PAGES[path] && PAGES[path].view.startsWith('project-'), path);
  }
});

test('an old tag that became a series leads to a series that exists', () => {
  for (const name of Object.values(TAGS_THAT_BECAME_SERIES)) assert.ok(SERIES[name], name);
});

test('every part of a series carries the series name above its title', () => {
  for (const [name, paths] of Object.entries(SERIES)) {
    for (const path of paths) {
      const file = new URL('../Source/assets/pages/' + PAGES[path].view + '.html', import.meta.url);
      const label = readFileSync(file, 'utf8').match(/<p class="mono eyebrow">([^<]*)<\/p>\s*<h1>/);
      assert.equal(label && label[1], name, path);
    }
  }
});
