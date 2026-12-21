// Who the visitor is, as far as the header is concerned: the parts of the
// account part of the header that need no page, so they can be tested without a browser.
// who-am-i.js draws what this decides.
//
// Sign-in lives on CodeOni Passport. The site only asks it, once per full page
// load, who this browser is, and shows the answer. It reads the name and
// nothing else from the reply; the ticket in it is thrown away unread, and
// nothing is kept on this site.
import { SITE_ADDRESS } from './site-pages.js';

const PASSPORT_ADDRESS = 'https://passport.codeoni.com';
const AUDIENCE = 'site'; // what Passport calls this site, so a ticket for it is no use in a game
const ASK_TIMEOUT_MS = 4000;
const KINDS = ['guest', 'full'];

/* Passport's address for the page's own address, or null where it would not answer (a local copy, a preview). */
export function passportFor(origin) {
  return origin === SITE_ADDRESS ? PASSPORT_ADDRESS : null;
}

/* The address Passport sends the visitor back to: always a page on this site, built from where the visitor is. */
export function returnAddressFor(pathname, search) {
  return SITE_ADDRESS + pathname + search;
}

/* A link to one of Passport's pages ("/sign-in", "/account", "/sign-out") that comes back to the given address. */
export function passportLink(passport, page, returnAddress) {
  return passport + page + '?return=' + encodeURIComponent(returnAddress);
}

/*
 * What Passport said, if it is the shape we know: { account }, where account is
 * null (no one) or { kind, name, handle }. Anything else gives null.
 */
export function readReply(body) {
  if (!body || typeof body !== 'object' || !('account' in body)) return null;
  const { account } = body;
  if (account === null) return { account: null };
  if (!account || typeof account !== 'object' || !KINDS.includes(account.kind)) return null;
  if (typeof account.name !== 'string' || !account.name.trim()) return null;
  const handle = account.handle;
  if (handle !== null && handle !== undefined && typeof handle !== 'string') return null;
  return { account: { kind: account.kind, name: account.name, handle: handle || null } };
}

/*
 * What the header shows. Nobody or a guest is asked to sign in: { signedIn:
 * false, links }, each link { page, text, className } (the page is one of
 * Passport's). A full account gets { signedIn: true, username }, the name the
 * menu button carries; the menu's own links (Account, Sign out) are fixed in index.html.
 */
export function whoFor(account) {
  if (!account || account.kind !== 'full')
    return {
      signedIn: false,
      links: [{ page: '/sign-in', text: 'Sign in', className: 'who-sign' }],
    };
  return { signedIn: true, username: account.handle ? '@' + account.handle : account.name };
}

/*
 * Asks Passport who this browser is. Gives { account } or, when Passport
 * cannot be reached, is slow, refuses or answers oddly, null: no retry, no message.
 */
export async function askWho(fetchIt, passport, timeoutMs = ASK_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchIt(passport + '/api/ticket', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aud: AUDIENCE }),
      signal: controller.signal,
    });
    return response.status === 200 ? readReply(await response.json()) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
