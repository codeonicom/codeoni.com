// The account part of the header: "Sign in" beside the theme button, or, for a
// signed-in visitor, a menu under their name.
//
// The slot and the menu's account parts in index.html are hidden. They show only
// when Passport has answered (see who-links.js); until then, and whenever
// Passport is away, the header is the header it always was. The name comes from
// outside, so it is written as text and never as markup.
import { byId, all } from './dom.js';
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
  if (className) link.className = className;
  link.textContent = text;
  return link;
}

/*
 * Draws the header for this account (null for nobody) and Passport's address.
 * Signed in, the menu container takes "signed-in", which swaps the theme button
 * for the name button; otherwise "Sign in" fills the slot. Safe to call again.
 */
export function showWho(account, passportAddress) {
  passport = passportAddress;
  const slot = byId('who');
  const menu = byId('theme-menu');
  const who = whoFor(account);
  menu.classList.toggle('signed-in', who.signedIn);
  menu.classList.remove('open');
  byId('account-toggle').setAttribute('aria-expanded', 'false');
  if (who.signedIn) {
    byId('account-name').textContent = who.username;
    byId('account-toggle').setAttribute('aria-label', who.username + ', account menu');
    slot.replaceChildren();
    slot.hidden = true;
  } else {
    slot.replaceChildren(...who.links.map(linkTag));
    slot.hidden = false;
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
