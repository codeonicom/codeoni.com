// Builds the response for a page.
//
// A page is two files put together: index.html, which is the frame every page
// shares (the header, the footer, the styles and scripts), and the page's own
// file in assets/pages/, named after its view. On the way out the frame is
// filled in for this address: the title and description, the facts search
// engines read, the menu item to mark, and the version on every file address.
//
// Nothing in a page is made for one visitor. Counts, visit totals and a
// visitor's own reactions arrive afterwards (see page-state.js). So a finished
// page is kept for a few minutes and sent to whoever asks next.
//
// A page whose address is not fixed (see link-pages.js) passes "extras":
//   pageData        what the page's scripts need to draw it, sent in the "page-data" tag
//   hideFromSearch  asks search engines not to list the page
//   status          the status to answer with, when it is not 200
// A page with pageData can differ by visitor, so it is never kept.
import { SITE_ADDRESS, fullTitle, menuItemFor, PAGES } from '../assets/scripts/site-pages.js';
import {
  isPublished,
  morePosts,
  postsForHomePage,
  publishedPosts,
} from '../assets/scripts/post-lists.js';
import {
  contentRulesAllowingScripts,
  fingerprintOf,
  withSecurityHeaders,
} from './security-headers.js';
import { countVisit } from './visit-counter.js';
import { deployVersion, importMapText, preloadTags, withVersion } from './site-files.js';
import { pageFacts, sharePicture } from './page-facts.js';
import { xmlText } from './feeds.js';

const SECONDS_A_PAGE_IS_KEPT = 300;
const PAGE_SLOT = '<!--page-->';
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/* Small helpers that describe one change to an HTML tag. */
const setText = (text) => ({
  element(tag) {
    tag.setInnerContent(text);
  },
});
const setRawText = (text) => ({
  element(tag) {
    tag.setInnerContent(text, { html: true });
  },
});
const setAttribute = (name, value) => ({
  element(tag) {
    tag.setAttribute(name, value);
  },
});
const showOnlyIf = (shouldShow) => ({
  element(tag) {
    if (shouldShow(tag)) tag.removeAttribute('hidden');
    else tag.setAttribute('hidden', '');
  },
});
const markCurrentIf = (isCurrent) => ({
  element(tag) {
    if (isCurrent(tag)) tag.setAttribute('aria-current', 'page');
  },
});
/* Adds the version to a tag's file address, when the file is one of the site's own. */
const stampVersion = (attribute, version) => ({
  element(tag) {
    const address = tag.getAttribute(attribute);
    if (address && address.startsWith('/assets/'))
      tag.setAttribute(attribute, withVersion(address, version));
  },
});

/*
 * Keeps a post dated later than today out of the lists, before any script
 * runs. blog.html features the newest post written, so when that one is not out
 * yet, the newest published post takes its place. post-extras.js and
 * blog-search.js do the same in the browser.
 */
export function hideUnpublished(rewriter, now) {
  const written = Object.keys(PAGES).filter((path) => PAGES[path].posted);
  for (const path of written.filter((other) => !isPublished(other, now))) {
    rewriter.on('#blog-posts a[href="' + path + '"]', setAttribute('hidden', ''));
  }
  const featured = publishedPosts(now)[0];
  if (featured && !isPublished(written[0], now))
    rewriter.on('#blog-posts a[href="' + featured + '"]', {
      element(tag) {
        tag.setAttribute('class', 'post latest panel pop');
        tag.prepend('<span class="mono eyebrow">Latest</span>', { html: true });
      },
    });
  return rewriter;
}

/* The blog tile on the home page lists every post. Keeps the newest published, and marks the recent ones. */
export function showHomePosts(rewriter, now) {
  const { paths, newPaths } = postsForHomePage(now);
  rewriter.on(
    '[data-home-post]',
    showOnlyIf((tag) => paths.includes(tag.getAttribute('data-home-post')))
  );
  for (const path of newPaths)
    rewriter.on('[data-home-post="' + path + '"] small', {
      element(tag) {
        tag.prepend('<span class="post-new"><span class="mono eyebrow">New</span> · </span>', {
          html: true,
        });
      },
    });
  return rewriter;
}

/* Writes the rows of "More posts" under a post. post-extras.js writes the same markup. */
export function showMorePosts(rewriter, path, now) {
  const rows = morePosts(path, now).map(
    (post) =>
      '<li><a href="' +
      post.path +
      '"><span><strong>' +
      xmlText(post.title) +
      '</strong><small>' +
      post.day +
      '</small></span></a></li>'
  );
  return rewriter.on('.more-posts ul', setRawText(rows.join('')));
}

/* JSON that is safe to place inside a <script> tag: no "<" that could end the tag early. */
function jsonForScriptTag(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

async function fileText(env, url, path) {
  const response = await env.ASSETS.fetch(new URL(path, url));
  if (!response.ok) throw new Error('Missing file: ' + path);
  return response.text();
}

/* The finished HTML for a page, as text. */
async function buildPage(url, page, env, version, extras) {
  const title = fullTitle(page);
  const address = SITE_ADDRESS + url.pathname;
  const [frame, pageHtml] = await Promise.all([
    fileText(env, url, '/index.html'),
    fileText(env, url, '/assets/pages/' + page.view + '.html'),
  ]);
  const now = Date.now();
  const isPost = Boolean(page.posted);

  const rewriter = new HTMLRewriter()
    // What search engines and link previews read.
    .on('title', setText(title))
    .on('meta[name="description"]', setAttribute('content', page.description))
    .on('meta[property="og:title"]', setAttribute('content', title))
    .on('meta[property="og:description"]', setAttribute('content', page.description))
    .on('meta[property="og:url"]', setAttribute('content', address))
    .on('meta[property="og:type"]', setAttribute('content', isPost ? 'article' : 'website'))
    .on('meta[property="og:image"]', setAttribute('content', sharePicture(url.pathname, page)))
    .on('link[rel="canonical"]', setAttribute('href', address))
    .on('#page-facts', setRawText(jsonForScriptTag(pageFacts(url.pathname, page))))
    .on('head', {
      element(tag) {
        const published = isPost
          ? '<meta property="article:published_time" content="' + page.posted + '">'
          : '';
        tag.append(published + preloadTags(version), { html: true });
      },
    })
    // Every file address carries the version, so a new deploy is a new address.
    .on('html', setAttribute('data-version', version))
    .on('link[rel="stylesheet"]', stampVersion('href', version))
    .on('script[src]', stampVersion('src', version))
    .on('#import-map', setRawText(importMapText(version)))
    .on(
      '[data-nav]',
      markCurrentIf((tag) => tag.getAttribute('data-nav') === menuItemFor(page))
    )
    // The playground shows either the list of games or one game.
    .on(
      '#game-hub',
      showOnlyIf(() => !page.game)
    )
    .on(
      '#game-stage',
      showOnlyIf(() => Boolean(page.game))
    )
    .on('#page-data', setRawText(jsonForScriptTag(extras.pageData || {})));
  if (isPost) showMorePosts(rewriter, url.pathname, now);
  const filledIn = hideUnpublished(showHomePosts(rewriter, now), now).transform(
    new Response(frame.replace(PAGE_SLOT, () => pageHtml))
  );

  return filledIn.text();
}

/* Where a finished page is kept: one place per address and per deploy. */
function keptPageKey(url, version) {
  return new Request(url.origin + '/kept-page/' + version + url.pathname);
}

export async function pageResponse(request, url, page, env, ctx, extras = {}) {
  // On a developer's own computer every load gets a fresh version and nothing is kept, so an edit shows at once.
  const deployed = LOCAL_HOSTS.includes(url.hostname) ? null : deployVersion(env);
  const version = deployed || 'local' + Date.now().toString(36);
  const sameForEveryone = Boolean(deployed) && !extras.pageData && request.method === 'GET';
  const kept = typeof caches === 'undefined' ? null : caches.default;

  if (!extras.status) countVisit(request, url, env, ctx); // an address that is not a page is not a visit

  let html = null;
  if (sameForEveryone && kept) {
    const found = await kept.match(keptPageKey(url, version));
    if (found) html = await found.text();
  }
  if (html === null) {
    html = await buildPage(url, page, env, version, extras);
    if (sameForEveryone && kept) {
      const copy = new Response(html, {
        headers: { 'Cache-Control': 'public, max-age=' + SECONDS_A_PAGE_IS_KEPT },
      });
      ctx.waitUntil(kept.put(keptPageKey(url, version), copy));
    }
  }

  // A post can be opened at its own address before its date, but is not for search engines yet.
  const early = Boolean(page.posted) && !isPublished(url.pathname, Date.now());
  const fingerprint = await fingerprintOf(importMapText(version));
  return withSecurityHeaders(new Response(html, { status: extras.status || 200 }), {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': contentRulesAllowingScripts(fingerprint),
    // The browser asks again each time. The answer is quick, because the page is kept ready on the server.
    'Cache-Control': sameForEveryone ? 'no-cache' : 'private, no-store',
    ...(extras.hideFromSearch || early ? { 'X-Robots-Tag': 'noindex' } : {}),
  });
}
