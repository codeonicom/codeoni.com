// Builds the response for a page. Every page is the same file, index.html,
// filled in on its way out: the title and description for this address, the
// right section showing, the visit totals, the play and view counts, and a
// pass on each script tag.
//
// A page whose address is not fixed (see link-pages.js) passes "extras":
//   pageData        what the page's scripts need to draw it, sent in the "page-data" tag
//   hideFromSearch  asks search engines not to list the page
import {
  SITE_ADDRESS,
  fullTitle,
  menuItemFor,
  postsForHomePage,
} from '../assets/scripts/site-pages.js';
import {
  createScriptPass,
  contentRulesAllowingScripts,
  withSecurityHeaders,
} from './security-headers.js';
import { countVisit, visitTotalsText } from './visit-counter.js';
import { readCounts } from './counters.js';
import { myReactions } from './reactions.js';
import { noteSeen } from './guests.js';

/* Small helpers that describe one change to an HTML tag. */
const setText = (text) => ({
  element(tag) {
    tag.setInnerContent(text);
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

/* JSON that is safe to place inside a <script> tag: no "<" that could end the tag early. */
function jsonForScriptTag(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export async function pageResponse(request, url, page, env, ctx, extras = {}) {
  const title = fullTitle(page);
  const address = SITE_ADDRESS + url.pathname;
  const scriptPass = createScriptPass();
  const visitTotals = await countVisit(request, url, env, ctx);
  // Asked for afresh, without the browser's "only if it changed" headers: the
  // file may be the same as last time, but what is filled in below is not.
  const indexHtml = await env.ASSETS.fetch(new URL('/', url));
  const homePosts = postsForHomePage(Date.now());
  const counts = await readCounts(env);
  // Only a visitor with a guest cookie has reactions to look up or a visit to record.
  const reactionsOfThisVisitor = await myReactions(request, env);
  await noteSeen(request, env, ctx);

  const filledIn = new HTMLRewriter()
    // What search engines and link previews read.
    .on('title', setText(title))
    .on('meta[name="description"]', setAttribute('content', page.description))
    .on('meta[property="og:title"]', setAttribute('content', title))
    .on('meta[property="og:description"]', setAttribute('content', page.description))
    .on('meta[property="og:url"]', setAttribute('content', address))
    .on('link[rel="canonical"]', setAttribute('href', address))
    // Show this page's section from the start, so the home page never flashes
    // by while the scripts load. page-router.js does the same for later clicks.
    .on(
      '[data-view]',
      showOnlyIf((tag) => tag.getAttribute('data-view') === page.view)
    )
    .on(
      '[data-nav]',
      markCurrentIf((tag) => tag.getAttribute('data-nav') === menuItemFor(page))
    )
    .on(
      '#game-hub',
      showOnlyIf(() => !page.game)
    )
    .on(
      '#game-stage',
      showOnlyIf(() => Boolean(page.game))
    )
    // The blog tile on the home page lists every post. Keep this week's, or the newest one.
    .on(
      '[data-home-post]',
      showOnlyIf((tag) => homePosts.paths.includes(tag.getAttribute('data-home-post')))
    )
    .on('#home-posts-label', setText(homePosts.newOnes ? 'New this week' : 'Latest post'))
    // Play and view counts travel on the <html> tag. counts.js reads them and shows them.
    .on('html', setAttribute('data-counts', JSON.stringify(counts)))
    // So do this visitor's own reactions. reactions.js marks them as chosen.
    .on('html', setAttribute('data-my-reactions', JSON.stringify(reactionsOfThisVisitor)))
    .on('#page-data', {
      element(tag) {
        tag.setInnerContent(jsonForScriptTag(extras.pageData || {}), { html: true });
      },
    })
    // The footer line. It stays empty, and hidden, when there are no totals.
    .on('#visits', {
      element(tag) {
        if (visitTotals) tag.setInnerContent(visitTotalsText(visitTotals));
      },
    })
    .on('script', setAttribute('nonce', scriptPass))
    .transform(indexHtml);

  const response = withSecurityHeaders(filledIn, {
    'Content-Security-Policy': contentRulesAllowingScripts(scriptPass),
    // Every page is made for one visitor at one moment, so nobody may keep a copy to reuse.
    'Cache-Control': 'private, no-store',
    ...(extras.hideFromSearch ? { 'X-Robots-Tag': 'noindex' } : {}),
  });
  response.headers.delete('ETag'); // the file's fingerprint says nothing about the filled-in page
  return response;
}
