// The page shown for an address that is not a page on the site. It is an
// ordinary page of the site (assets/pages/not-found.html), with the header and
// the menu, answered with the status 404.
import { SITE_NAME } from '../assets/scripts/site-pages.js';
import { withSecurityHeaders } from './security-headers.js';
import { pageResponse } from './page-response.js';

const NOT_FOUND_PAGE = {
  view: 'not-found',
  title: 'Page not found',
  description: 'There is nothing at this address on CodeOni.',
};

// Sent only if the page itself cannot be put together.
const PLAIN_HTML =
  '<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found · ' +
  SITE_NAME +
  '</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:12px;text-align:center;background:#14121E;color:#F8F3ED;font:1.1rem system-ui,sans-serif"><h1 style="margin:0">Page not found</h1><p style="margin:0">There is nothing at this address.</p><p><a href="/" style="color:#FF8B24">Go to the home page</a></p></body></html>';

function plainNotFoundResponse() {
  const response = new Response(PLAIN_HTML, { status: 404 });
  return withSecurityHeaders(response, { 'Content-Type': 'text/html; charset=utf-8' });
}

export async function notFoundResponse(request, url, env, ctx) {
  try {
    // Every unknown address gets the same page, so it is built once and kept under one address.
    const sameForAll = new URL('/not-found', url);
    return await pageResponse(request, sameForAll, NOT_FOUND_PAGE, env, ctx, {
      status: 404,
      hideFromSearch: true,
    });
  } catch {
    return plainNotFoundResponse();
  }
}
