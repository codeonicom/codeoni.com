// A blog post lives in several places at once. Run with:  npm test
// Each post in PAGES needs its own file in assets/pages/, a row in the blog list and an
// entry on the home page tile, and nothing in those places may be left without a post in PAGES.
// The title and the day shown in the list must also agree with PAGES.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CATEGORIES, PAGES, categoryName } from '../Source/assets/scripts/site-pages.js';

const PAGES_FOLDER = new URL('../Source/assets/pages/', import.meta.url);
const pageFile = (name) => readFileSync(new URL(name, PAGES_FOLDER), 'utf8');
const blogHtml = pageFile('blog.html');
const homeHtml = pageFile('home.html');

const postPaths = Object.keys(PAGES).filter((path) => PAGES[path].posted);

// The post files, by the view each one holds: post-hello.html holds data-view="post-hello".
const sectionViews = readdirSync(PAGES_FOLDER)
  .filter((name) => name.startsWith('post-') && name.endsWith('.html'))
  .map((name) => name.slice(0, -'.html'.length));
const listMatch = blogHtml.match(/<ul class="posts" id="blog-posts">([\s\S]*?)<\/ul>/);
assert.ok(listMatch, 'blog.html has no <ul class="posts" id="blog-posts"> list');
const listBlock = listMatch[1];
const listRows = [
  ...listBlock.matchAll(/<li><a class="post[^"]*" href="([^"]+)">(.*?)<\/a><\/li>/g),
];
const homeEntries = [...homeHtml.matchAll(/data-home-post="([^"]+)"/g)].map((m) => m[1]);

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

test('every blog post in PAGES has a file in assets/pages', () => {
  assert.deepEqual(onlyInFirst(viewsOfPosts, sectionViews), []);
});

test('every post file in assets/pages belongs to a blog post in PAGES', () => {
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

test('the blog list features the post written first in PAGES, and only that one', () => {
  const featured = listRows.filter((m) => m[0].includes('class="post latest panel pop"'));
  assert.deepEqual(
    featured.map((m) => m[1]),
    [postPaths[0]]
  );
});

test('each post file holds the section for its own view', () => {
  for (const view of sectionViews) {
    const html = pageFile(view + '.html');
    assert.match(html, new RegExp('^<section[^>]*\\sdata-view="' + view + '"'), view);
  }
});

test('every blog post says what kind of post it is, with a category that exists', () => {
  for (const path of postPaths) {
    const category = PAGES[path].category;
    assert.ok(category, path + ' has no category');
    assert.ok(CATEGORIES[category], path + ' has the unknown category ' + category);
    assert.equal(categoryName(PAGES[path]), CATEGORIES[category]);
  }
});

test('only blog posts have a category', () => {
  for (const [path, page] of Object.entries(PAGES))
    if (!page.posted) assert.equal(page.category, undefined, path);
});
