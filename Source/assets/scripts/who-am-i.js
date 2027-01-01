// The account part of the header, beside the theme button: "Sign in", or, for a
// signed-in visitor, their name, which opens a menu with Account and Sign out.
// The theme button and its menu are the same either way (see theme-controls.js).
//
// Both account parts in index.html are hidden. One shows only when Passport has
// answered (see who-links.js); until then, and whenever Passport is away, the
// header is the header it always was. The name comes from outside, so it is
// written as text and never as markup.
import { byId, all } from './dom.js';
import { closeHeaderMenus } from './header-menus.js';
import { passportFor, returnAddressFor, passportLink, whoFor, askWho } from './who-links.js';

let passport = null; // Passport's address, once known; the links are only made after that

/* Points every Passport link (sign in, and the menu's Account and Sign out) at the page now showing, so signing in or out comes back to it. */
export function refreshWhoLinks() {
  if (!passport) return;
  const here = returnAddressFor(location.pathname, location.search);
  for (const link of all('a[data-page]'))
    link.href = passportLink(passport, link.dataset.page, here);
}

function linkTag({ page, text, className }) {
  const link = document.createElement('a');
  link.dataset.page = page;
  link.rel = 'nofollow'; // a search engine would follow it once for every page it is on
  if (className) link.className = className;
  link.textContent = text;
  return link;
}

/*
 * Draws the header for this account (null for nobody) and Passport's address:
 * the name button and its menu for a signed-in visitor, otherwise "Sign in" in
 * the slot. Safe to call again.
 */
export function showWho(account, passportAddress) {
  passport = passportAddress;
  const slot = byId('who');
  const menu = byId('account-menu');
  const who = whoFor(account);
  closeHeaderMenus();
  menu.hidden = !who.signedIn;
  slot.hidden = who.signedIn;
  if (who.signedIn) {
    byId('account-name').textContent = who.username;
    byId('account-toggle').setAttribute('aria-label', who.username + ', account menu');
    slot.replaceChildren();
  } else {
    slot.replaceChildren(...who.links.map(linkTag));
  }
  refreshWhoLinks();
}

/* Asks once for this page load. The header stays as it was unless there is an answer. */
export async function startWhoAmI() {
  const address = passportFor(location.origin);
  if (!address || !byId('who')) return;
  const reply = await askWho(fetch, address);
  if (reply) showWho(reply.account, address);
}
