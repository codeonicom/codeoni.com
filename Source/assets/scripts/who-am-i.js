// The account link in the header: "Sign in", or the visitor's name and "Sign out".
//
// The slot in index.html is empty and hidden. It is filled only when Passport
// has answered (see who-links.js); until then, and whenever Passport is away,
// the header is the header it always was. The name comes from outside, so it
// is written as text and never as markup.
import { byId, all } from './dom.js';
import { passportFor, returnAddressFor, passportLink, linksFor, askWho } from './who-links.js';

let passport = null; // Passport's address, once known; the links are only made after that

/* Points every link in the slot at the page now showing, so signing in or out comes back to it. */
export function refreshWhoLinks() {
  if (!passport) return;
  const here = returnAddressFor(location.pathname, location.search);
  for (const link of all('#who a')) link.href = passportLink(passport, link.dataset.page, here);
}

function linkTag({ page, text, className }) {
  const link = document.createElement('a');
  link.dataset.page = page;
  if (className) link.className = className;
  if (className === 'who-name') {
    const name = document.createElement('bdi'); // keeps a name in another direction from mixing with the rest
    name.textContent = text;
    link.append(name);
  } else link.textContent = text;
  return link;
}

/* Asks once for this page load. The slot stays hidden unless there is an answer. */
export async function startWhoAmI() {
  passport = passportFor(location.origin);
  const slot = byId('who');
  if (!passport || !slot) return;
  const reply = await askWho(fetch, passport);
  if (!reply) return;
  slot.replaceChildren(...linksFor(reply.account).map(linkTag));
  refreshWhoLinks();
  slot.hidden = false;
}
