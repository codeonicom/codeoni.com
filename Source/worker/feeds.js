// The files that programs read rather than people:
//
//   /robots.txt        tells search engines and other robots what they may read
//   /sitemap.xml       every page on the site, for search engines
//   /feed.xml          the blog posts, newest first, for feed readers (RSS)
//   /links/feed.xml    the saved links, newest first, for feed readers (RSS)
//
// The first three are worked out from the list of pages in site-pages.js, so a
// new page or post appears in them without any further step. The links come
// from the database.
import { PAGES, SITE_ADDRESS, SITE_NAME, categoryName } from '../assets/scripts/site-pages.js';
import { isPublished, publishedPosts } from '../assets/scripts/post-lists.js';
import { typeLabel } from '../assets/scripts/link-kinds.js';
import { listLinks } from './links.js';
import { withSecurityHeaders } from './security-headers.js';

const SECONDS_A_FEED_IS_KEPT = 3600;
const MOST_LINKS_IN_FEED = 50;

const ROBOTS = [
  'User-agent: *',
  'Allow: /',
  'Disallow: /admin/',
  'Disallow: /api/',
  '',
  'Sitemap: ' + SITE_ADDRESS + '/sitemap.xml',
  '',
].join('\n');

/* Text that is safe inside an XML tag. */
export function xmlText(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fileResponse(body, contentType) {
  return withSecurityHeaders(new Response(body), {
    'Content-Type': contentType,
    'Cache-Control': 'public, max-age=' + SECONDS_A_FEED_IS_KEPT,
  });
}

export function robotsText() {
  return ROBOTS;
}

/* A post dated later than "now" is left out of the sitemap and the blog feed. */
export function sitemapXml(now = Date.now()) {
  const listed = Object.entries(PAGES).filter(
    ([path, page]) => !page.posted || isPublished(path, now)
  );
  const entries = listed.map(([path, page]) => {
    const changed = page.updated || page.posted;
    return (
      '<url><loc>' +
      xmlText(SITE_ADDRESS + path) +
      '</loc>' +
      (changed ? '<lastmod>' + changed + '</lastmod>' : '') +
      '</url>'
    );
  });
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries.join('\n') +
    '\n</urlset>\n'
  );
}

/* One feed: its own title and address, then its items. Each item is { title, address, day, summary, topics }. */
function rssXml({ title, description, pageAddress, feedAddress, items }) {
  const itemXml = items.map(
    (item) =>
      '<item><title>' +
      xmlText(item.title) +
      '</title><link>' +
      xmlText(item.address) +
      '</link><guid isPermaLink="true">' +
      xmlText(item.address) +
      '</guid><pubDate>' +
      item.day.toUTCString() +
      '</pubDate><description>' +
      xmlText(item.summary) +
      '</description>' +
      item.topics.map((topic) => '<category>' + xmlText(topic) + '</category>').join('') +
      '</item>'
  );
  const newest = items.length ? items[0].day : new Date(0);
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>\n<title>' +
    xmlText(title) +
    '</title><link>' +
    xmlText(pageAddress) +
    '</link><description>' +
    xmlText(description) +
    '</description><language>en</language><lastBuildDate>' +
    newest.toUTCString() +
    '</lastBuildDate><atom:link href="' +
    xmlText(feedAddress) +
    '" rel="self" type="application/rss+xml"/>\n' +
    itemXml.join('\n') +
    '\n</channel></rss>\n'
  );
}

export function blogFeedXml(now = Date.now()) {
  return rssXml({
    title: 'Blog · ' + SITE_NAME,
    description: PAGES['/blog'].description,
    pageAddress: SITE_ADDRESS + '/blog',
    feedAddress: SITE_ADDRESS + '/feed.xml',
    items: publishedPosts(now).map((path) => {
      const page = PAGES[path];
      return {
        title: page.title,
        address: SITE_ADDRESS + path,
        day: new Date(page.posted + 'T00:00:00Z'),
        summary: page.description,
        topics: [categoryName(page), ...(page.tags || [])].filter(Boolean),
      };
    }),
  });
}

/* What a feed reader shows for a saved link: why it was kept, or failing that what it is. */
function linkSummary(link) {
  if (link.summary) return link.summary;
  const byAuthor = link.author ? ' by ' + link.author : '';
  return typeLabel(link.type) + byAuthor + ' on ' + link.site + '.';
}

export function linksFeedXml(links) {
  return rssXml({
    title: 'Links · ' + SITE_NAME,
    description: PAGES['/links'].description,
    pageAddress: SITE_ADDRESS + '/links',
    feedAddress: SITE_ADDRESS + '/links/feed.xml',
    items: links.slice(0, MOST_LINKS_IN_FEED).map((link) => ({
      title: link.title,
      address: SITE_ADDRESS + '/u/' + link.code,
      day: new Date(link.created * 1000),
      summary: linkSummary(link),
      topics: link.topics,
    })),
  });
}

/* Answers the four addresses above, or returns null for any other address. */
export async function feedResponse(url, env) {
  if (url.pathname === '/robots.txt')
    return fileResponse(robotsText(), 'text/plain; charset=utf-8');
  if (url.pathname === '/sitemap.xml')
    return fileResponse(sitemapXml(), 'application/xml; charset=utf-8');
  if (url.pathname === '/feed.xml')
    return fileResponse(blogFeedXml(), 'application/rss+xml; charset=utf-8');
  if (url.pathname === '/links/feed.xml') {
    let links = [];
    try {
      links = await listLinks(env, { includePrivate: false });
    } catch {
      // The database cannot be reached. An empty feed is better than an error for a feed reader.
    }
    return fileResponse(linksFeedXml(links), 'application/rss+xml; charset=utf-8');
  }
  return null;
}
