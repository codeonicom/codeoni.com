// Addresses that should send the visitor somewhere else.
import { SITE_ADDRESS } from '../assets/scripts/site-pages.js';

// Old page addresses that now live somewhere else.
const MOVED_PAGES = {
  '/blog/one-page-no-build-step': '/blog/hello-i-am-pasan',
  '/brand': '/projects/codeoni',
};

/* Returns the address to redirect to, or null when this address is fine as it is. */
export function redirectTarget(url) {
  if (url.hostname === 'www.codeoni.com') {
    return SITE_ADDRESS + url.pathname + url.search;
  }
  const hasTrailingSlash = url.pathname.length > 1 && url.pathname.endsWith('/');
  if (hasTrailingSlash) {
    return url.origin + url.pathname.replace(/\/+$/, '') + url.search;
  }
  if (MOVED_PAGES[url.pathname]) {
    return url.origin + MOVED_PAGES[url.pathname];
  }
  return null;
}
