// What the blog shows either side of a post's date, in the browser and on the server. Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, SITE_ADDRESS } from '../Source/assets/scripts/site-pages.js';
import { morePosts, neighbourPosts } from '../Source/assets/scripts/post-lists.js';
import { FakeElement, useFakeDocument } from './fake-dom.mjs';
import {
  hideUnpublished,
  pageResponse,
  showHomePosts,
  showMorePosts,
} from '../Source/worker/page-response.js';

useFakeDocument();
const { fillMorePosts, markNew } = await import('../Source/assets/scripts/post-extras.js');
const { featureNewest, searchablePosts } = await import('../Source/assets/scripts/blog-search.js');

const LAUNCH = '/blog/every-bingo-board-has-a-number';
const BEFORE_LAUNCH = '/blog/when-two-players-turn-out-to-be-one';
const BEFORE = Date.parse('2026-12-31T23:59:59Z');
const ON_THE_DAY = Date.parse('2027-01-01T00:00:00Z');
const LAST_NEW_MOMENT = Date.parse('2027-01-07T23:59:59Z');
const A_WEEK_ON = Date.parse('2027-01-08T00:00:00Z');
const everyPost = Object.keys(PAGES).filter((path) => PAGES[path].posted);

/* A stand-in for HTMLRewriter that keeps what it was asked to change. */
function recordingRewriter() {
  const rules = new Map();
  return {
    rules,
    on(selector, handler) {
      rules.set(selector, handler);
      return this;
    },
    /* What the rule for a selector does to a tag. */
    apply(selector) {
      const changes = { attributes: {}, prepended: '', content: '' };
      rules.get(selector).element({
        setAttribute: (name, value) => (changes.attributes[name] = value),
        removeAttribute: (name) => delete changes.attributes[name],
        prepend: (html) => (changes.prepended = html),
        setInnerContent: (html) => (changes.content = html),
        getAttribute: () => null,
      });
      return changes;
    },
  };
}

const row = (path) => '#blog-posts a[href="' + path + '"]';

test('the server hides the launch post from the blog list and features the one before', () => {
  const rewriter = hideUnpublished(recordingRewriter(), BEFORE);
  assert.equal(rewriter.apply(row(LAUNCH)).attributes.hidden, '');
  const featured = rewriter.apply(row(BEFORE_LAUNCH));
  assert.equal(featured.attributes.class, 'post latest panel pop');
  assert.match(featured.prepended, />Latest</);
});

test('from its day the server leaves the blog list as written', () => {
  assert.equal(hideUnpublished(recordingRewriter(), ON_THE_DAY).rules.size, 0);
});

test('the server marks the launch post new for seven days', () => {
  const selector = '[data-home-post="' + LAUNCH + '"] small';
  assert.ok(!showHomePosts(recordingRewriter(), BEFORE).rules.has(selector));
  for (const now of [ON_THE_DAY, LAST_NEW_MOMENT])
    assert.ok(showHomePosts(recordingRewriter(), now).rules.has(selector));
  assert.ok(!showHomePosts(recordingRewriter(), A_WEEK_ON).rules.has(selector));
});

/* A home page row as the browser reads it from the server: with the mark when the server said new. */
function homeRow(serverSaidNew) {
  const line = new FakeElement('small', '', '1 Jan 2027 · 16 minute read');
  if (serverSaidNew)
    line.prepend(
      new FakeElement('span', 'post-new', new FakeElement('span', 'mono eyebrow', 'New'), ' · ')
    );
  return new FakeElement('li', '', line);
}

test('marking as new writes what the server writes, and taking it off leaves the date', () => {
  const rewriter = showHomePosts(recordingRewriter(), ON_THE_DAY);
  const server = rewriter.apply('[data-home-post="' + LAUNCH + '"] small').prepended;
  const fresh = homeRow(false);
  markNew(fresh, true);
  markNew(fresh, true);
  assert.equal(fresh.querySelector('small').innerHTML, server + '1 Jan 2027 · 16 minute read');
  for (const fromServer of [fresh, homeRow(true)]) {
    markNew(fromServer, false);
    assert.equal(fromServer.querySelector('small').innerHTML, '1 Jan 2027 · 16 minute read');
  }
});

test('"More posts" has three published posts, none of them linked already', () => {
  for (const now of [BEFORE, ON_THE_DAY])
    for (const path of everyPost) {
      const shown = morePosts(path, now).map((post) => post.path);
      const linked = [path, ...Object.values(neighbourPosts(path, now))];
      assert.equal(shown.length, 3, path);
      assert.ok(!shown.some((other) => linked.includes(other)), path);
      // The launch post is the newest, so it is listed from its day wherever it is not linked already.
      assert.equal(shown.includes(LAUNCH), now >= ON_THE_DAY && !linked.includes(LAUNCH), path);
    }
});

test('the browser and the server write "More posts" alike, before and after midnight', () => {
  const path = '/blog/writing-a-game-down-exactly-once';
  const list = new FakeElement('ul');
  const section = new FakeElement('section', '', new FakeElement('nav', 'more-posts', list));
  // The same list drawn again after midnight, as in a tab left open.
  for (const now of [BEFORE, ON_THE_DAY]) {
    fillMorePosts(section, path, now);
    const server = showMorePosts(recordingRewriter(), path, now).apply('.more-posts ul').content;
    assert.equal(list.innerHTML, server);
    assert.equal(list.children.length, 3);
  }
});

test('the browser lists a post on the blog page from its day', () => {
  const paths = (now) => searchablePosts(now).map((post) => post.path);
  assert.ok(!paths(BEFORE).includes(LAUNCH));
  assert.equal(paths(ON_THE_DAY)[0], LAUNCH);
});

test('the browser moves the featured panel to the newest published post', () => {
  const written = new FakeElement('a', 'post latest panel pop');
  written.href = LAUNCH;
  written.prepend(new FakeElement('span', 'mono eyebrow', 'Latest'));
  written.hidden = true; // as the server leaves it before the day
  const older = new FakeElement('a', 'post');
  older.href = BEFORE_LAUNCH;
  const list = new FakeElement('ul', '', written, older);

  featureNewest(list, BEFORE_LAUNCH);
  assert.equal(written.className, 'post');
  assert.equal(written.textContent, '');
  assert.equal(written.hidden, false);
  assert.equal(older.className, 'post latest panel pop');
  assert.equal(older.textContent, 'Latest');

  featureNewest(list, LAUNCH);
  assert.equal(written.textContent, 'Latest');
  assert.equal(older.className, 'post');
  assert.equal(older.textContent, '');
});

test('a post opened before its date is kept out of search engines until then', async (t) => {
  globalThis.HTMLRewriter = class {
    on() {
      return this;
    }
    transform(response) {
      return response;
    }
  };
  const env = { ASSETS: { fetch: async () => new Response('<!--page-->') } };
  const robotsHeader = async (path, now) => {
    t.mock.method(Date, 'now', () => now);
    const request = new Request(SITE_ADDRESS + path);
    const ctx = { waitUntil: () => {} };
    const response = await pageResponse(request, new URL(request.url), PAGES[path], env, ctx);
    return response.headers.get('X-Robots-Tag');
  };
  assert.equal(await robotsHeader(LAUNCH, BEFORE), 'noindex');
  assert.equal(await robotsHeader(LAUNCH, ON_THE_DAY), null);
  assert.equal(await robotsHeader(BEFORE_LAUNCH, BEFORE), null);
  assert.equal(await robotsHeader('/blog', BEFORE), null);
});
