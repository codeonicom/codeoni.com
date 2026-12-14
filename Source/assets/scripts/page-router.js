// Moves between pages without reloading. Every page is a <section data-view>
// in index.html; the router shows the one for the current address and hides
// the rest. The list of pages is in site-pages.js.
import { PAGES, fullTitle, menuItemFor, postCountName } from './site-pages.js';
import { byId, all } from './dom.js';
import { openGame } from './game-table.js';
import { drawBrandColours } from './brand-colours.js';
import { addOneOncePerVisit } from './counts.js';

/* "/about/" and "/about" are the same page. */
function withoutTrailingSlash(path) {
  return path.replace(/\/+$/, '') || '/';
}

function currentPath() {
  return withoutTrailingSlash(location.pathname);
}

/* Shows the page for the address now in the address bar. */
function showCurrentPage() {
  let page = PAGES[currentPath()];
  if (!page) {
    page = PAGES['/'];
    history.replaceState(null, '', '/');
  }

  for (const section of all('[data-view]')) {
    section.hidden = section.dataset.view !== page.view;
  }
  for (const link of all('[data-nav]')) {
    if (link.dataset.nav === menuItemFor(page)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = fullTitle(page);
  window.scrollTo(0, 0);

  if (page.view === 'brand') drawBrandColours();
  if (page.view === 'playground') {
    // The playground shows either the list of games or one game.
    byId('game-hub').hidden = Boolean(page.game);
    byId('game-stage').hidden = !page.game;
  }
  if (page.game) openGame(page.game);
  if (page.posted) addOneOncePerVisit(postCountName(currentPath())); // a blog post was opened
}

/* A plain left click on a link to one of this site's pages. */
function isClickOnSitePage(event, link) {
  const isPlainLeftClick = !event.defaultPrevented && event.button === 0 &&
    !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  return isPlainLeftClick && link && !link.target &&
    link.origin === location.origin && Boolean(PAGES[withoutTrailingSlash(link.pathname)]);
}

function onLinkClick(event) {
  const link = event.target.closest ? event.target.closest('a[href]') : null;
  if (!isClickOnSitePage(event, link)) return;

  event.preventDefault();
  const path = withoutTrailingSlash(link.pathname);
  if (path !== currentPath()) history.pushState(null, '', path);
  showCurrentPage();
}

/* Addresses from before the site had paths, such as /#projects, move to /projects. */
function moveOldHashAddress() {
  if (location.pathname !== '/') return;
  const oldName = location.hash.slice(1);
  const path = Object.keys(PAGES).find((candidate) => PAGES[candidate].view === oldName);
  if (path) history.replaceState(null, '', path);
}

export function startPageRouter() {
  window.addEventListener('popstate', showCurrentPage); // the back and forward buttons
  document.addEventListener('click', onLinkClick);
  moveOldHashAddress();
  showCurrentPage();
}
