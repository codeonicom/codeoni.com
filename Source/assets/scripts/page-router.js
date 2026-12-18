// Moves between pages without reloading. Every page is a <section data-view>
// in index.html; the router shows the one for the current address and hides
// the rest. The list of pages is in site-pages.js. A page whose address is
// not fixed, such as one saved link, is described by the server instead (see
// page-data.js).
import { PAGES, fullTitle, menuItemFor, postCountName, toolCountName } from './site-pages.js';
import { byId, all } from './dom.js';
import { openGame } from './game-table.js';
import { drawBrandColours } from './brand-colours.js';
import { addOneOncePerVisit } from './counts.js';
import { pageData } from './page-data.js';
import { showLinksPage } from './links-page.js';
import { showLinkPage } from './link-page.js';
import { showBlogPage } from './blog-search.js';
import { showPageContents } from './page-contents.js';

/* "/about/" and "/about" are the same page. */
function withoutTrailingSlash(path) {
  return path.replace(/\/+$/, '') || '/';
}

function currentPath() {
  return withoutTrailingSlash(location.pathname);
}

/* The page at an address: one from the list, or the one the server described for this address. */
function pageAt(path) {
  return PAGES[path] || (pageData.path === path ? pageData.page : null);
}

/* Shows the page for the address now in the address bar. */
function showCurrentPage() {
  let page = pageAt(currentPath());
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
  showPageContents(all('[data-view]').find((section) => !section.hidden));
  // An address may name a heading in a post, such as /blog/a-post#the-honest-part.
  const heading = location.hash && byId(decodeURIComponent(location.hash.slice(1)));
  if (heading) heading.scrollIntoView();
  else window.scrollTo(0, 0);

  if (page.view === 'project-codeoni') drawBrandColours();
  if (page.view === 'playground') {
    // The playground shows either the list of games or one game.
    byId('game-hub').hidden = Boolean(page.game);
    byId('game-stage').hidden = !page.game;
  }
  if (page.game) openGame(page.game);
  if (page.posted) addOneOncePerVisit(postCountName(currentPath())); // a blog post was opened
  if (page.tool) addOneOncePerVisit(toolCountName(page.tool, 'visits')); // a tool was opened
  if (page.view === 'blog') showBlogPage();
  if (page.view === 'links') showLinksPage();
  if (page.view === 'link') showLinkPage();
  // The owner's page is loaded only when it is shown, so visitors never download it.
  if (page.view === 'admin-links')
    import('./admin-links.js').then((adminLinks) => adminLinks.showAdminLinks());
}

/* A plain left click on a link to one of this site's pages. */
function isClickOnSitePage(event, link) {
  const isPlainLeftClick =
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey;
  return (
    isPlainLeftClick &&
    link &&
    !link.target &&
    link.origin === location.origin &&
    Boolean(PAGES[withoutTrailingSlash(link.pathname)])
  );
}

function onLinkClick(event) {
  const link = event.target.closest ? event.target.closest('a[href]') : null;
  if (!isClickOnSitePage(event, link)) return;
  if (link.hash && withoutTrailingSlash(link.pathname) === currentPath()) return; // to a heading on this page: the browser does it

  event.preventDefault();
  // The part after "?" is kept: the Links and Blog pages read what to show from it.
  const address = withoutTrailingSlash(link.pathname) + link.search + link.hash;
  if (address !== currentPath() + location.search + location.hash)
    history.pushState(null, '', address);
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
