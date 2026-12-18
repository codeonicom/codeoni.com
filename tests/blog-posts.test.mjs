// A blog post lives in several places at once. Run with:  node --test tests
// Each post in PAGES needs its own section, a row in the blog list and an entry on the
// home page tile, and nothing in those places may be left without a post in PAGES.
// The title and the day shown in the list must also agree with PAGES.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGES } from '../Source/assets/scripts/site-pages.js';

const html = readFileSync(new URL('../Source/index.html', import.meta.url), 'utf8');

const postPaths = Object.keys(PAGES).filter((path) => PAGES[path].posted);

const sectionViews = [...html.matchAll(/<section[^>]*\sdata-view="(post-[^"]+)"/g)].map(
  (m) => m[1]
);
const listMatch = html.match(/<ul class="posts" id="blog-posts">([\s\S]*?)<\/ul>/);
assert.ok(listMatch, 'index.html has no <ul class="posts" id="blog-posts"> list');
const listBlock = listMatch[1];
const listRows = [
  ...listBlock.matchAll(/<li><a class="post[^"]*" href="([^"]+)">(.*?)<\/a><\/li>/g)
];
const homeEntries = [...html.matchAll(/data-home-post="([^"]+)"/g)].map((m) => m[1]);

const viewsOfPosts = postPaths.map((path) => PAGES[path].view);
const rowPaths = listRows.map((m) => m[1]);

function onlyInFirst(first, second) {
  return first.filter((item) => !second.includes(item));
}

test('the test finds the posts it is meant to compare', () => {
  assert.ok(postPaths.length > 0);
  assert.equal(sectionViews.length, postPaths.length);
  assert.equal(rowPaths.length, postPaths.length);
  assert.equal(homeEntries.length, postPaths.length);
});

test('every blog post in PAGES has a page section in index.html', () => {
  assert.deepEqual(onlyInFirst(viewsOfPosts, sectionViews), []);
});

test('every post section in index.html belongs to a blog post in PAGES', () => {
  assert.deepEqual(onlyInFirst(sectionViews, viewsOfPosts), []);
});

test('every blog post in PAGES has a row in the blog list, once', () => {
  assert.deepEqual(onlyInFirst(postPaths, rowPaths), []);
  assert.equal(new Set(rowPaths).size, rowPaths.length);
});

test('every row in the blog list belongs to a blog post in PAGES', () => {
  assert.deepEqual(onlyInFirst(rowPaths, postPaths), []);
});

test('every blog post in PAGES has an entry on the home page tile, once', () => {
  assert.deepEqual(onlyInFirst(postPaths, homeEntries), []);
  assert.equal(new Set(homeEntries).size, homeEntries.length);
});

test('every entry on the home page tile belongs to a blog post in PAGES', () => {
  assert.deepEqual(onlyInFirst(homeEntries, postPaths), []);
});

test('each row in the blog list shows the title and the day from PAGES', () => {
  for (const [, path, row] of listRows) {
    const titleMatch = row.match(/<strong>(.*?)<\/strong>/);
    const dayMatch = row.match(/<time datetime="([^"]+)"/);
    assert.ok(titleMatch, `${path}: the row has no <strong> title`);
    assert.ok(dayMatch, `${path}: the row has no <time datetime> day`);
    const title = titleMatch[1].replace(/\.$/, '');
    const day = dayMatch[1];
    assert.equal(title, PAGES[path].title, `${path}: title`);
    assert.equal(day, PAGES[path].posted, `${path}: day`);
  }
});
