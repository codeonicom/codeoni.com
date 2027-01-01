// The files for programs: robots.txt, the sitemap and the two feeds. Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  CATEGORIES,
  PAGES,
  SITE_ADDRESS,
  sharePicturePath,
} from '../Source/assets/scripts/site-pages.js';
import {
  blogFeedXml,
  feedResponse,
  linksFeedXml,
  robotsText,
  sitemapXml,
  xmlText,
} from '../Source/worker/feeds.js';
import { pageFacts, sharePicture } from '../Source/worker/page-facts.js';
import { isFilteredLinksList } from '../Source/worker/link-pages.js';

const postPaths = Object.keys(PAGES).filter((path) => PAGES[path].posted);
const countOf = (text, piece) => text.split(piece).length - 1;
/* A day by which every post written so far is out. */
const ALL_OUT = Math.max(...postPaths.map((path) => Date.parse(PAGES[path].posted)));

test('robots.txt lets robots read the pages, keeps them out of the admin and API, and names the sitemap', () => {
  const robots = robotsText();
  assert.ok(robots.includes('User-agent: *\nAllow: /\n'));
  assert.ok(robots.includes('Disallow: /admin/'));
  assert.ok(robots.includes('Disallow: /api/'));
  assert.ok(robots.includes('Sitemap: ' + SITE_ADDRESS + '/sitemap.xml'));
});

test('the sitemap lists every page once, with the day for each post', () => {
  const sitemap = sitemapXml(ALL_OUT);
  assert.equal(countOf(sitemap, '<url>'), Object.keys(PAGES).length);
  for (const path of Object.keys(PAGES))
    assert.ok(sitemap.includes('<loc>' + SITE_ADDRESS + path + '</loc>'), path);
  assert.equal(countOf(sitemap, '<lastmod>'), postPaths.length);
});

test('the blog feed has every post, newest first, with its address and summary', () => {
  const feed = blogFeedXml(ALL_OUT);
  assert.equal(countOf(feed, '<item>'), postPaths.length);
  const newest = [...postPaths].sort((a, b) => PAGES[b].posted.localeCompare(PAGES[a].posted))[0];
  assert.ok(
    feed.indexOf('<item>') === feed.indexOf('<item><title>' + xmlText(PAGES[newest].title))
  );
  for (const path of postPaths) {
    assert.ok(feed.includes('<link>' + SITE_ADDRESS + path + '</link>'), path);
    assert.ok(feed.includes(xmlText(PAGES[path].description)), path);
  }
  assert.ok(feed.includes('<atom:link href="' + SITE_ADDRESS + '/feed.xml" rel="self"'));
});

test('a post dated later is in neither the blog feed nor the sitemap until its day', () => {
  const launch = SITE_ADDRESS + '/blog/every-bingo-board-has-a-number<';
  const before = Date.parse('2026-12-31T23:59:59Z');
  const onTheDay = Date.parse('2027-01-01T00:00:00Z');
  for (const file of [blogFeedXml, sitemapXml]) {
    assert.ok(!file(before).includes(launch));
    assert.ok(file(onTheDay).includes(launch));
  }
});

test('the links feed points at each link page, and text from the database cannot break the XML', () => {
  const links = [
    {
      code: 'k3f9xa',
      title: 'Caching <fast> & "safe"',
      site: 'example.com',
      author: '',
      type: 'article',
      topics: ['caching'],
      summary: '',
      created: 1797000000,
    },
  ];
  const feed = linksFeedXml(links);
  assert.equal(countOf(feed, '<item>'), 1);
  assert.ok(feed.includes('<link>' + SITE_ADDRESS + '/u/k3f9xa</link>'));
  assert.ok(feed.includes('Caching &lt;fast&gt; &amp; &quot;safe&quot;'));
  assert.ok(feed.includes('<category>caching</category>'));
  assert.ok(feed.includes('on example.com.'));
  assert.equal(countOf(linksFeedXml([]), '<item>'), 0);
});

test('each of the four addresses is answered with its own kind of file, and nothing else is', async () => {
  const at = (path) => feedResponse(new URL(SITE_ADDRESS + path), {});
  assert.match((await at('/robots.txt')).headers.get('Content-Type'), /^text\/plain/);
  assert.match((await at('/sitemap.xml')).headers.get('Content-Type'), /^application\/xml/);
  assert.match((await at('/feed.xml')).headers.get('Content-Type'), /^application\/rss\+xml/);
  // No database here: the links feed is empty rather than an error.
  const linksFeed = await at('/links/feed.xml');
  assert.equal(linksFeed.status, 200);
  assert.equal(countOf(await linksFeed.text(), '<item>'), 0);
  assert.equal(await at('/blog'), null);
});

test('a blog post is described to search engines as an article by its author', () => {
  const path = postPaths[0];
  const facts = pageFacts(path, PAGES[path]);
  assert.equal(facts['@type'], 'BlogPosting');
  assert.equal(facts.headline, PAGES[path].title);
  assert.equal(facts.datePublished, PAGES[path].posted);
  assert.equal(facts.url, SITE_ADDRESS + path);
  assert.equal(facts.author.name, 'Pasan Ratnayake');
});

test('the home page describes the site and its author, and other pages are plain web pages', () => {
  const kinds = pageFacts('/', PAGES['/'])['@graph'].map((thing) => thing['@type']);
  assert.deepEqual(kinds, ['WebSite', 'Person']);
  assert.equal(pageFacts('/projects', PAGES['/projects'])['@type'], 'WebPage');
  assert.equal(pageFacts('/about', PAGES['/about'])['@type'], 'ProfilePage');
});

test('a page shows the site picture in link previews unless it names its own', () => {
  assert.equal(sharePicture('/about', {}), SITE_ADDRESS + '/assets/og.jpg');
  assert.equal(
    sharePicture('/about', { picture: '/assets/x.jpg' }),
    SITE_ADDRESS + '/assets/x.jpg'
  );
});

test('a blog post shows its own card in link previews', () => {
  const post = { posted: '2026-12-14' };
  assert.equal(sharePicture('/blog/a-post', post), SITE_ADDRESS + '/assets/share/a-post.jpg');
  assert.equal(
    sharePicture('/blog/a-post', { ...post, picture: '/assets/x.jpg' }),
    SITE_ADDRESS + '/assets/x.jpg'
  );
  assert.equal(pageFacts('/blog/a-post', post).image, SITE_ADDRESS + '/assets/share/a-post.jpg');
});

test('every blog post has its card, so none goes out with a broken picture', () => {
  for (const [path, page] of Object.entries(PAGES)) {
    if (!page.posted || page.picture) continue;
    const file = new URL('../Source' + sharePicturePath(path), import.meta.url);
    assert.ok(existsSync(file), path + ' has no card: run "npm run share-pictures"');
  }
});

test('a post tells the feed and search engines what kind of post it is', () => {
  const path = postPaths[0];
  const kind = CATEGORIES[PAGES[path].category];
  assert.ok(blogFeedXml(ALL_OUT).includes('<category>' + kind + '</category>'));
  assert.equal(pageFacts(path, PAGES[path]).articleSection, kind);
});

test('the Links page showing part of the list is kept out of search engines, and the whole list is not', () => {
  const filtered = (path) => isFilteredLinksList(new URL(SITE_ADDRESS + path));
  assert.equal(filtered('/links'), false);
  assert.equal(filtered('/links?topic=caching'), true);
  assert.equal(filtered('/links?q=cache'), true);
  assert.equal(filtered('/links?by=site'), true);
  assert.equal(filtered('/links?topic='), false);
  assert.equal(filtered('/links?utm_source=feed'), false);
  assert.equal(filtered('/blog?topic=caching'), false);
});
