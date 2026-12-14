// What the server sent along with this page for its scripts to use. It is in
// a tag at the end of index.html, <script type="application/json" id="page-data">,
// which the server fills in (see worker/page-response.js). Most pages get {}.
//
//   path     the address the data belongs to
//   page     which section to show, for addresses that are not in site-pages.js
//   link     on a saved link's page, the link
//   isOwner  true when the site's owner is signed in
import { byId } from './dom.js';

function readPageData() {
  try {
    return JSON.parse(byId('page-data').textContent || '{}');
  } catch {
    return {};
  }
}

export const pageData = readPageData();

/* Builds a tag in one line: element('p', 'muted', 'Some text'). */
export function element(tagName, className, text) {
  const created = document.createElement(tagName);
  if (className) created.className = className;
  if (text) created.textContent = text;
  return created;
}
