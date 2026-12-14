// The server side of the site. It runs for every request except files under
// /assets/, and decides what to answer:
//
//   1. an address that has moved     -> a redirect           (worker/redirects.js)
//   2. the page reporting a game played or a post viewed -> the new total (worker/counters.js)
//      the page sending a reaction to a post             -> the new totals (worker/reactions.js)
//   3. an address that is not a page -> "page not found"     (worker/not-found-page.js)
//   4. a page                        -> index.html, filled in (worker/page-response.js)
//
// The list of pages is in assets/scripts/site-pages.js.
import { PAGES } from './assets/scripts/site-pages.js';
import { redirectTarget } from './worker/redirects.js';
import { countsResponse } from './worker/counters.js';
import { reactionsResponse } from './worker/reactions.js';
import { notFoundResponse } from './worker/not-found-page.js';
import { pageResponse } from './worker/page-response.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    const newAddress = redirectTarget(url);
    if (newAddress) return Response.redirect(newAddress, 301);

    if (url.pathname === '/api/counts') return countsResponse(request, url, env);
    if (url.pathname === '/api/reactions') return reactionsResponse(request, url, env, ctx);

    const page = PAGES[url.pathname];
    if (!page) return notFoundResponse();

    return pageResponse(request, url, page, env, ctx);
  }
};
