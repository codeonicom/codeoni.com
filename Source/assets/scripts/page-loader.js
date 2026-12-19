// Fetches a page's own HTML. Every page is a file in /assets/pages/, named
// after its view (see site-pages.js), such as /assets/pages/post-hello.html.
//
// The first page a visitor opens arrives whole from the server. After that the
// router (page-router.js) asks here for the next page and swaps it in, so the
// header, the styles and the scripts are not loaded again.
//
// A page is fetched once and then remembered until the tab is closed. The
// address carries the version of the deploy, so the browser can keep the file
// for a long time too.
import { root } from './dom.js';

const fetched = new Map(); // by view: a promise of the page's HTML

/* The HTML of a page, as text. Fails when the file cannot be fetched. */
export function pageHtml(view) {
  if (!fetched.has(view)) {
    const address = '/assets/pages/' + view + '.html?v=' + (root.dataset.version || '');
    const arriving = fetch(address).then((response) =>
      response.ok ? response.text() : Promise.reject(new Error('No page at ' + address))
    );
    // A page that failed to arrive is asked for again next time.
    arriving.catch(() => fetched.delete(view));
    fetched.set(view, arriving);
  }
  return fetched.get(view);
}

/* Starts fetching a page that is likely to be opened next, such as one whose link is under the pointer. */
export function fetchAhead(view) {
  pageHtml(view).catch(() => {
    /* it will be asked for again if the link is opened */
  });
}

/* The readable text of a page's article, for searching. Empty when the page has none. */
export async function articleText(view) {
  const holder = document.createElement('template');
  holder.innerHTML = await pageHtml(view);
  const body = holder.content.querySelector('.article-body');
  return body ? body.textContent : '';
}
