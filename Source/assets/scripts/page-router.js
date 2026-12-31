// Moves between pages without reloading. The first page arrives whole from
// the server. After that a click on a link to another page of the site fetches
// only that page's own HTML (see page-loader.js) and swaps it into <main>; the
// header, the styles and the scripts stay as they are. The list of pages is in
// site-pages.js. A page whose address is not fixed, such as one saved link, is
// described by the server instead (see page-data.js).
//
// After a page is swapped in, drawPage adds what scripts add to it: counts,
// reactions, tags, the series links, coloured code. Scripts that only one page
// needs, such as the game table, are fetched when that page is shown.
import {
  PAGES,
  SITE_ADDRESS,
  fullTitle,
  menuItemFor,
  postCountName,
  toolCountName,
} from './site-pages.js';
import { byId, all } from './dom.js';
import { addOneOncePerVisit, showAllCounts } from './counts.js';
import { pageData } from './page-data.js';
import { pageHtml, fetchAhead } from './page-loader.js';
import { showBlogPage, showPostTags } from './blog-search.js';
import { showSeriesOnPost, showSeriesOnProject, showSeriesOnBlogList } from './blog-series.js';
import { startCodeBlocks } from './blog-code.js';
import { drawAllReactions } from './reactions.js';
import { drawMiniBoards } from './mini-boards.js';
import { showPostExtras, showHomePosts } from './post-extras.js';
import { showPageContents } from './page-contents.js';
import { refreshWhoLinks } from './who-am-i.js';

const SCROLL_SAVE_DELAY = 150; // milliseconds after the last scroll

let newestShow = 0; // counts calls to showCurrentPage, so a slow page cannot replace a newer one
let brandColours = null; // brand-colours.js, once the codeoni.com project page has been opened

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

/* The view now in <main>, such as "blog", or '' when it is empty. */
function viewOnScreen() {
  const section = byId('main').querySelector('[data-view]');
  return section ? section.dataset.view : '';
}

/* Adds to the page now in <main> everything that scripts add. Safe to call again on the same page. */
function drawPage(page, path) {
  const section = byId('main').querySelector('.view[data-view]');
  drawMiniBoards();
  showAllCounts();
  drawAllReactions();
  startCodeBlocks();
  showHomePosts();
  if (page.posted) {
    showPostTags(section);
    showSeriesOnPost(section, path);
    showPostExtras(section, path);
  }
  showSeriesOnProject(section, path);
  if (byId('blog-posts')) showSeriesOnBlogList(byId('blog-posts'));
  if (section.querySelector('[data-demo]'))
    import('./demo-lost-reply.js').then((demo) => demo.startLostReplyDemo());
  if (section.querySelector('[data-launch-numbers]'))
    import('./launch-numbers.js').then((launch) => launch.showLaunchNumbers());
  if (section.querySelector('[data-take-snake-bot]'))
    import('./take-snake-bot.js').then((take) => take.showSnakeBot());
}

/* What only one page needs. Its script is fetched the first time the page is shown. */
function startPageOwnScripts(page) {
  if (page.view === 'project-codeoni') {
    import('./brand-colours.js').then((module) => {
      brandColours = module;
      if (viewOnScreen() !== 'project-codeoni') return;
      module.startCopyColoursButton();
      module.drawBrandColours();
    });
  }
  if (page.view === 'playground') {
    // The playground shows either the list of games or one game.
    byId('game-hub').hidden = Boolean(page.game);
    byId('game-stage').hidden = !page.game;
    import('./game-table.js').then((table) => {
      if (viewOnScreen() !== 'playground') return;
      table.startGameTable();
      if (page.game) table.openGame(page.game);
    });
  }
  if (page.view === 'lab') {
    import('./lab-page.js').then((lab) => {
      if (viewOnScreen() === 'lab') lab.showLabPage(page.labItem);
    });
  }
  if (page.view === 'blog') showBlogPage();
  if (page.view === 'links') import('./links-page.js').then((links) => links.showLinksPage());
  if (page.view === 'link') import('./link-page.js').then((link) => link.showLinkPage());
  // The owner's pages are loaded only when they are shown, so visitors never download them.
  if (page.view === 'admin-links')
    import('./admin-links.js').then((adminLinks) => adminLinks.showAdminLinks());
  if (page.view === 'admin-counts')
    import('./admin-counts.js').then((adminCounts) => adminCounts.showAdminCounts());
}

/* The theme or the accent colour changed. The specification page shows the colours in use, so it is drawn again. */
export function redrawAfterLookChange() {
  if (brandColours && viewOnScreen() === 'project-codeoni') brandColours.drawBrandColours();
}

/* What the browser tab, a bookmark and a shared link say about the page. */
function describePage(page, path) {
  document.title = fullTitle(page);
  const set = (selector, attribute, value) => {
    const tag = document.querySelector(selector);
    if (tag && value) tag.setAttribute(attribute, value);
  };
  set('link[rel="canonical"]', 'href', SITE_ADDRESS + path);
  set('meta[name="description"]', 'content', page.description);
}

/* Puts the keyboard and screen readers at the top of the new page: on its heading, which is then read out. */
function moveFocusToPage() {
  const heading = all('#main h1').find((candidate) => candidate.offsetParent !== null);
  const target = heading || byId('main');
  target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
}

/*
 * Shows the page for the address now in the address bar.
 *   isFirst    the page the server sent is already in <main>
 *   scrollTo   how far down to start, when going back to a page seen before
 */
async function showCurrentPage({ isFirst = false, scrollTo = 0 } = {}) {
  const thisShow = ++newestShow;
  const path = currentPath();
  const page = pageAt(path);
  if (!page) {
    // Not an address this script knows. The server has the last word on it:
    // what it sent stays on screen, or it is asked for the page in full.
    if (!isFirst) location.reload();
    return;
  }

  if (viewOnScreen() !== page.view) {
    let html;
    try {
      html = await pageHtml(page.view);
    } catch {
      location.reload(); // the page could not be fetched: let the server answer in full
      return;
    }
    if (thisShow !== newestShow) return; // the visitor has already moved on
    byId('main').innerHTML = html;
  }

  for (const link of all('[data-nav]')) {
    if (link.dataset.nav === menuItemFor(page)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  describePage(page, path);
  drawPage(page, path);
  showPageContents(byId('main').querySelector('.view[data-view]'));
  startPageOwnScripts(page);
  refreshWhoLinks(); // the sign-in links come back to the page now showing

  // An address may name a heading in a post, such as /blog/a-post#the-honest-part.
  const heading = location.hash && byId(decodeURIComponent(location.hash.slice(1)));
  if (heading) heading.scrollIntoView();
  else window.scrollTo(0, scrollTo);
  if (!isFirst && !heading) moveFocusToPage();

  if (page.posted) addOneOncePerVisit(postCountName(path)); // a blog post was opened
  if (page.tool) addOneOncePerVisit(toolCountName(page.tool, 'visits')); // a tool was opened
}

/* The link to one of this site's pages that an event happened on, or null. */
function sitePageLink(event) {
  const link = event.target.closest ? event.target.closest('a[href]') : null;
  const isSitePage =
    link &&
    !link.target &&
    link.origin === location.origin &&
    Boolean(PAGES[withoutTrailingSlash(link.pathname)]);
  return isSitePage ? link : null;
}

function isPlainLeftClick(event) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

function onLinkClick(event) {
  const link = sitePageLink(event);
  if (!link || !isPlainLeftClick(event)) return;
  if (link.hash && withoutTrailingSlash(link.pathname) === currentPath()) return; // to a heading on this page: the browser does it

  event.preventDefault();
  // The part after "?" is kept: the Links and Blog pages read what to show from it.
  const address = withoutTrailingSlash(link.pathname) + link.search + link.hash;
  if (address !== currentPath() + location.search + location.hash) {
    saveScrollPosition();
    history.pushState(null, '', address);
  }
  showCurrentPage();
}

/* A pointer or the keyboard has reached a link: its page is probably next, so it is fetched now. */
function onLinkApproached(event) {
  const link = sitePageLink(event);
  if (link) fetchAhead(PAGES[withoutTrailingSlash(link.pathname)].view);
}

/*
 * How far down the visitor has scrolled is kept with the page's place in the
 * browser's history, so the back button returns to the same spot. The browser
 * would do this by itself, but it restores the position before the page it
 * belongs to has been swapped back in.
 */
function saveScrollPosition() {
  history.replaceState({ ...history.state, scroll: window.scrollY }, '');
}

function startKeepingScrollPositions() {
  history.scrollRestoration = 'manual';
  let waiting;
  window.addEventListener(
    'scroll',
    () => {
      clearTimeout(waiting);
      waiting = setTimeout(saveScrollPosition, SCROLL_SAVE_DELAY);
    },
    { passive: true }
  );
}

/* Addresses from before the site had paths, such as /#projects, move to /projects. */
function moveOldHashAddress() {
  if (location.pathname !== '/') return;
  const oldName = location.hash.slice(1);
  const path = Object.keys(PAGES).find((candidate) => PAGES[candidate].view === oldName);
  if (path) history.replaceState(null, '', path);
}

/* Draws the counts and reactions again. Called when the totals arrive from the server. */
export function redrawNumbers() {
  showAllCounts();
  drawAllReactions();
}

export function startPageRouter() {
  // The back and forward buttons.
  window.addEventListener('popstate', (event) =>
    showCurrentPage({ scrollTo: (event.state && event.state.scroll) || 0 })
  );
  document.addEventListener('click', onLinkClick);
  document.addEventListener('pointerover', onLinkApproached, { passive: true });
  document.addEventListener('focusin', onLinkApproached);
  document.addEventListener('touchstart', onLinkApproached, { passive: true });
  startKeepingScrollPositions();
  moveOldHashAddress();
  // A reloaded page starts where the visitor left it.
  showCurrentPage({ isFirst: true, scrollTo: (history.state && history.state.scroll) || 0 });
}
