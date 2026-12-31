// Which blog posts the home page shows. Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGES } from '../Source/assets/scripts/site-pages.js';
import {
  isPublished,
  postsForHomePage,
  publishedPosts,
} from '../Source/assets/scripts/post-lists.js';

const newestFirst = Object.keys(PAGES)
  .filter((path) => PAGES[path].posted)
  .sort((first, second) => PAGES[second].posted.localeCompare(PAGES[first].posted));
const DAY = 24 * 60 * 60 * 1000;
const dayOf = (path) => Date.parse(PAGES[path].posted);
const publishedBy = (now) => newestFirst.filter((path) => dayOf(path) <= now);
const newestDay = dayOf(newestFirst[0]);

test('always shows the three newest posts published by then', () => {
  for (const now of [newestDay - DAY, newestDay + DAY, newestDay + 365 * DAY])
    assert.deepEqual(postsForHomePage(now).paths, publishedBy(now).slice(0, 3));
});

test('a post dated after today is not shown, and appears on its day', () => {
  assert.ok(!postsForHomePage(newestDay - 1).paths.includes(newestFirst[0]));
  assert.equal(postsForHomePage(newestDay).paths[0], newestFirst[0]);
});

test('marks as new only the rows from the last week', () => {
  const now = newestDay;
  const { paths, newPaths } = postsForHomePage(now);
  assert.deepEqual(
    newPaths,
    paths.filter((path) => now - dayOf(path) < 7 * DAY)
  );
  assert.ok(newPaths.includes(newestFirst[0]));
  assert.ok(!postsForHomePage(newestDay + 7 * DAY).newPaths.includes(newestFirst[0]));
  assert.deepEqual(postsForHomePage(newestDay + 365 * DAY).newPaths, []);
});

test('on 1 January 2027 the three posts of the last days are all new', () => {
  const { paths, newPaths } = postsForHomePage(Date.parse('2027-01-01'));
  assert.equal(paths.length, 3);
  assert.deepEqual(newPaths, [
    '/blog/every-bingo-board-has-a-number',
    '/blog/before-the-launch',
    '/blog/a-bot-that-plays-snake-by-watching',
  ]);
});

test('a post is published from its day on', () => {
  const launch = '/blog/every-bingo-board-has-a-number';
  assert.equal(isPublished(launch, Date.parse('2026-12-31T23:59:59Z')), false);
  assert.equal(isPublished(launch, Date.parse('2027-01-01T00:00:00Z')), true);
  assert.equal(publishedPosts(Date.parse('2027-01-01'))[0], launch);
  assert.ok(!publishedPosts(Date.parse('2026-12-28')).includes(launch));
});

test('the tile on the home page is headed "Latest posts"', () => {
  const home = readFileSync(new URL('../Source/assets/pages/home.html', import.meta.url), 'utf8');
  assert.match(home, /<span id="home-posts-label">Latest posts<\/span>/);
});

test('shows nothing before the first post', () => {
  const firstDay = dayOf(newestFirst.at(-1));
  assert.deepEqual(postsForHomePage(firstDay - DAY), { paths: [], newPaths: [] });
});
