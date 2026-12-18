// The page shown for an address that is not a page on the site.
import { SITE_NAME } from '../assets/scripts/site-pages.js';
import { withSecurityHeaders } from './security-headers.js';

const NOT_FOUND_HTML =
  '<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found · ' +
  SITE_NAME +
  '</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:12px;text-align:center;background:#14121E;color:#F8F3ED;font:1.1rem system-ui,sans-serif"><h1 style="margin:0">Page not found</h1><p style="margin:0">There is nothing at this address.</p><p><a href="/" style="color:#FF8B24">Go to the home page</a></p></body></html>';

export function notFoundResponse() {
  const response = new Response(NOT_FOUND_HTML, { status: 404 });
  return withSecurityHeaders(response, { 'Content-Type': 'text/html; charset=utf-8' });
}
