// Which blog posts the home page shows. Run with:  node --test tests
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, postsForHomePage } from '../Source/assets/scripts/site-pages.js';

const newestFirst = Object.keys(PAGES)
  .filter((path) => PAGES[path].posted)
  .sort((first, second) => PAGES[second].posted.localeCompare(PAGES[first].posted));
const dayAfterNewest = Date.parse(PAGES[newestFirst[0]].posted) + 24 * 60 * 60 * 1000;

test('shows at most the three newest posts of the week', () => {
  const shown = postsForHomePage(dayAfterNewest);
  assert.equal(shown.newOnes, true);
  assert.ok(shown.paths.length <= 3);
  assert.deepEqual(shown.paths, newestFirst.slice(0, shown.paths.length));
});

test('shows only the newest post when none is from the last week', () => {
  const aYearLater = dayAfterNewest + 365 * 24 * 60 * 60 * 1000;
  assert.deepEqual(postsForHomePage(aYearLater), { paths: [newestFirst[0]], newOnes: false });
});
